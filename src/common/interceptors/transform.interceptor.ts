import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { randomUUID } from 'crypto';

export interface Response<T> {
  data: T;
  meta: {
    requestId: string;
    timestamp: string;
  };
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  Response<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<T>> {
    const request = context.switchToHttp().getRequest() as {
      requestId?: string;
    }; // FIX: read shared ID
    const requestId = (request.requestId ??= randomUUID()); // FIX: same ID reused in filter

    return next.handle().pipe(
      map((data) => ({
        data,
        meta: {
          requestId, // FIX: was randomUUID() new each time
          timestamp: new Date().toISOString(),
        },
      })),
    );
  }
}
