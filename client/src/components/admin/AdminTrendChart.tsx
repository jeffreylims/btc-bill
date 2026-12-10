import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import type { TopLevelFormatterParams } from 'echarts/types/dist/shared';
import { Activity } from 'lucide-react';

import type { AdminTrendPoint } from '@shared/api.interface';

interface AdminTrendChartProps {
  trend: AdminTrendPoint[];
  rangeDays: number;
}

interface ChartPalette {
  primary: string;
  foreground: string;
  muted: string;
  border: string;
  card: string;
}

/**
 * 读取 tailwind-theme.css 里的设计 token，转换为 ECharts 可解析的颜色字符串。
 */
const normalizeColor = (raw: string): string =>
  raw.replace(
    /^hsla?\(\s*([^/)]*)\)$/i,
    (_match: string, body: string) => {
      const parts = body
        .trim()
        .split(/\s+/)
        .filter((part: string) => part.length > 0);
      return parts.length === 3
        ? `hsl(${parts.join(', ')})`
        : raw;
    },
  );

const readToken = (name: string, fallback: string): string => {
  if (typeof window === 'undefined') {
    return fallback;
  }
  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw ? normalizeColor(raw) : fallback;
};

const readPalette = (): ChartPalette => ({
  primary: readToken('--chart-1', 'hsl(170, 46%, 22%)'),
  foreground: readToken('--foreground', 'hsl(170, 18%, 10%)'),
  muted: readToken('--muted-foreground', 'hsl(170, 7%, 43%)'),
  border: readToken('--border', 'hsl(166, 12%, 90%)'),
  card: readToken('--card', 'hsl(0, 0%, 100%)'),
});

const CHART_FONT =
  'Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif';

const AdminTrendChart = ({
  trend,
  rangeDays,
}: AdminTrendChartProps) => {
  const palette = useMemo<ChartPalette>(() => readPalette(), []);

  const option = useMemo<EChartsOption>(
    () => ({
      color: [palette.primary],
      textStyle: {
        fontFamily: CHART_FONT,
        color: palette.foreground,
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: palette.card,
        borderColor: palette.border,
        borderWidth: 1,
        padding: [8, 10],
        textStyle: {
          color: palette.foreground,
          fontSize: 11,
          fontFamily: CHART_FONT,
        },
        axisPointer: {
          type: 'line',
          lineStyle: {
            color: palette.border,
            type: 'dashed',
          },
        },
        extraCssText:
          'border-radius:14px;box-shadow:0 18px 42px -26px hsl(170 30% 12% / 0.22);',
        formatter: (params: TopLevelFormatterParams) => {
          const list = Array.isArray(params) ? params : [params];
          const point = list[0];
          if (!point) {
            return '';
          }
          return [
            `<div style="font-size:11px;color:${palette.muted}">${point.name}</div>`,
            `<div style="margin-top:3px;font-size:12px;font-weight:600;color:${palette.foreground}">查询 ${String(point.value ?? 0)} 次</div>`,
          ].join('');
        },
      },
      grid: {
        left: 8,
        right: 18,
        top: 16,
        bottom: 8,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trend.map((point: AdminTrendPoint) => point.date),
        axisLine: { lineStyle: { color: palette.border } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.muted,
          fontSize: 10,
          fontFamily: CHART_FONT,
          hideOverlap: true,
          margin: 10,
        },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: palette.muted,
          fontSize: 10,
          fontFamily: CHART_FONT,
        },
        splitLine: {
          lineStyle: { color: palette.border },
        },
      },
      series: [
        {
          name: '查询次数',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: true,
          data: trend.map((point: AdminTrendPoint) => point.queryCount),
          lineStyle: {
            width: 2,
            color: palette.primary,
          },
          itemStyle: {
            color: palette.primary,
            borderColor: palette.card,
            borderWidth: 2,
          },
          areaStyle: {
            color: palette.primary,
            opacity: 0.08,
          },
          emphasis: {
            focus: 'series',
          },
        },
      ],
    }),
    [trend, palette],
  );

  const hasData = trend.some(
    (point: AdminTrendPoint) => point.queryCount > 0,
  );

  return (
    <section className="surface-card p-5 md:p-6">
      <div className="space-y-1">
        <h2 className="text-[14px] font-semibold tracking-tight">
          近 {rangeDays} 天查询趋势
        </h2>
        <p className="text-[11px] leading-5 text-muted-foreground">
          按北京时间归日，含成功与失败
        </p>
      </div>

      <div className="mt-4">
        {hasData ? (
          <div
            role="img"
            aria-label={`近 ${rangeDays} 天查询趋势折线图`}
          >
            <ReactECharts
              option={option}
              theme="ud"
              style={{ height: 300 }}
              notMerge
            />
          </div>
        ) : (
          <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-muted-foreground">
            <Activity className="size-5" strokeWidth={1.5} />
            <p className="text-[12px]">
              近 {rangeDays} 天还没有查询记录
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

export default AdminTrendChart;
