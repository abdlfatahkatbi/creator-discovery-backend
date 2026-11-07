import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { randomUUID } from 'crypto';
import { Paginated } from '../dto/pagination.dto';

export interface ResponseMeta {
  requestId: string;
  timestamp: string;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface Response<T> {
  data: T;
  meta: ResponseMeta;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  Response<unknown>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<unknown>> {
    const request = context.switchToHttp().getRequest() as {
      requestId?: string;
    };
    const requestId = (request.requestId ??= randomUUID());

    return next.handle().pipe(
      map((data): Response<unknown> => {
        const meta: ResponseMeta = {
          requestId,
          timestamp: new Date().toISOString(),
        };

        // Paginated results carry their own meta; merge it into the envelope
        // so the list lands in `data` and the counters in `meta`.
        if (data instanceof Paginated) {
          return { data: data.data, meta: { ...meta, ...data.meta } };
        }

        return { data, meta };
      }),
    );
  }
}
