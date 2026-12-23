import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  CashFlowMappingInputDto,
  RemoveCashFlowMappingQueryDto,
  UpdateCashFlowMappingInputDto,
} from './cash-flow-mapping.dto';

const refusedOf = (type: new () => object, sent: object): string[] =>
  validateSync(plainToInstance(type, sent)).map(({ property }) => property);

describe('CashFlowMappingInputDto (Bảng 4.19a)', () => {
  it('leaves an empty field to 5e, and "Không tính" off when it is left out', () => {
    const sent = { direction: null, contraAccountId: null, sampleEntryId: null, indicatorId: null };

    expect(refusedOf(CashFlowMappingInputDto, sent)).toEqual([]);
    expect(plainToInstance(CashFlowMappingInputDto, sent).isExcluded).toBe(false);
  });

  it('refuses isExcluded as null: the column has no "none"', () => {
    expect(refusedOf(CashFlowMappingInputDto, { isExcluded: null })).toEqual(['isExcluded']);
  });

  it('refuses a time that is no instant, on a save and on a delete', () => {
    const sent = { expectedUpdatedAt: '2026-W52-1' };

    expect(refusedOf(UpdateCashFlowMappingInputDto, sent)).toEqual(['expectedUpdatedAt']);
    expect(refusedOf(RemoveCashFlowMappingQueryDto, sent)).toEqual(['expectedUpdatedAt']);
  });
});
