import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, firstValueFrom } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';
import { Paginated } from '../dto/pagination.dto';

function context(): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

function handlerReturning(value: unknown): CallHandler {
  return { handle: () => of(value) } as CallHandler;
}

describe('TransformInterceptor', () => {
  const interceptor = new TransformInterceptor();

  it('wraps a plain payload in data/meta', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(context(), handlerReturning({ id: '1' })),
    );

    expect(result.data).toEqual({ id: '1' });
    expect(result.meta).toEqual(
      expect.objectContaining({
        requestId: expect.any(String),
        timestamp: expect.any(String),
      }),
    );
  });

  it('unwraps Paginated results into data plus pagination meta', async () => {
    const paginated = new Paginated(['a', 'b'], {
      total: 42,
      page: 2,
      limit: 10,
      totalPages: 5,
    });

    const result = await firstValueFrom(
      interceptor.intercept(context(), handlerReturning(paginated)),
    );

    expect(result.data).toEqual(['a', 'b']);
    expect(result.meta).toEqual(
      expect.objectContaining({
        total: 42,
        page: 2,
        limit: 10,
        totalPages: 5,
        requestId: expect.any(String),
        timestamp: expect.any(String),
      }),
    );
  });

  it('keeps requestId stable across the response', async () => {
    const result = await firstValueFrom(
      interceptor.intercept(context(), handlerReturning('ok')),
    );

    expect(result.meta.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });
});
