import { BadRequestException } from '@nestjs/common';

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface QueryDateRange {
  from?: Date;
  toExclusive?: Date;
}

export function parseQueryDateRange(
  fromText?: string,
  toText?: string,
): QueryDateRange {
  const range: QueryDateRange = {};
  if (fromText) {
    range.from = shanghaiDayStart(fromText);
  }
  if (toText) {
    range.toExclusive = new Date(
      shanghaiDayStart(toText).getTime() + DAY_MS,
    );
  }
  if (range.from && range.toExclusive && range.from >= range.toExclusive) {
    throw new BadRequestException('开始日期不能晚于结束日期');
  }
  return range;
}

export function shanghaiDayStart(value: string): Date {
  if (!DATE_PATTERN.test(value)) {
    throw new BadRequestException('日期格式应为 YYYY-MM-DD');
  }
  const [yearText, monthText, dayText] = value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new BadRequestException('日期不存在，请检查年月日');
  }
  return new Date(utcDate.getTime() - SHANGHAI_OFFSET_MS);
}

export function startOfShanghaiDayOffset(
  daysAgo: number,
  now: Date = new Date(),
): Date {
  const shifted = new Date(now.getTime() + SHANGHAI_OFFSET_MS);
  const dayStartUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() - daysAgo,
  );
  return new Date(dayStartUtc - SHANGHAI_OFFSET_MS);
}

export function formatShanghaiDate(value: Date | string): string {
  const shifted = new Date(new Date(value).getTime() + SHANGHAI_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShanghaiDateTime(value: Date | string): string {
  const shifted = new Date(new Date(value).getTime() + SHANGHAI_OFFSET_MS);
  const date = formatShanghaiDate(value);
  const hour = String(shifted.getUTCHours()).padStart(2, '0');
  const minute = String(shifted.getUTCMinutes()).padStart(2, '0');
  const second = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${date} ${hour}:${minute}:${second}`;
}
