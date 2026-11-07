import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  Paginated,
  PaginationQueryDto,
} from './pagination.dto';

async function parse(raw: Record<string, unknown>) {
  const dto = plainToInstance(PaginationQueryDto, raw);
  return { dto, errors: await validate(dto) };
}

describe('PaginationQueryDto', () => {
  it('applies defaults when nothing is sent', async () => {
    const { dto, errors } = await parse({});

    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(DEFAULT_PAGE);
    expect(dto.limit).toBe(DEFAULT_LIMIT);
  });

  it('converts query strings to numbers', async () => {
    const { dto, errors } = await parse({ page: '2', limit: '10' });

    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(10);
  });

  it('computes skip and take', async () => {
    const { dto } = await parse({ page: '2', limit: '10' });

    expect(dto.skip).toBe(10);
    expect(dto.take).toBe(10);
  });

  it('rejects page below 1', async () => {
    const { errors } = await parse({ page: '0' });

    expect(errors.length).toBeGreaterThan(0);
  });

  it(`rejects limit above ${MAX_LIMIT}`, async () => {
    const { errors } = await parse({ limit: String(MAX_LIMIT + 1) });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects non-numeric values', async () => {
    const { errors } = await parse({ page: 'abc' });

    expect(errors.length).toBeGreaterThan(0);
  });

  it('builds pagination meta', async () => {
    const { dto } = await parse({ page: '2', limit: '10' });

    expect(dto.buildMeta(47)).toEqual({
      total: 47,
      page: 2,
      limit: 10,
      totalPages: 5,
    });
  });

  it('rounds totalPages up for a partial last page', async () => {
    const { dto } = await parse({ page: '1', limit: '10' });

    expect(dto.buildMeta(41).totalPages).toBe(5);
  });

  it('wraps results in a Paginated marker', () => {
    const wrapped = new Paginated(['a'], {
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });

    expect(wrapped).toBeInstanceOf(Paginated);
    expect(wrapped.data).toEqual(['a']);
  });
});
