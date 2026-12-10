import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import type { TopLevelFormatterParams } from 'echarts/types/dist/shared';
import { Activity } from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
} from '@client/src/components/ui/card';
import type { AdminTrendPoint } from '@shared/api.interface';

interface AdminTrendChartProps {
  trend: AdminTrendPoint[];
  rangeDays: number;
}

const CHART_COLORS = {
  primary: '#c0540c',
  foreground: '#251d18',
  muted: '#766c60',
  border: '#e3dcd3',
  card: '#ffffff',
} as const;

const CHART_FONT =
  'Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif';

const AdminTrendChart = ({
  trend,
  rangeDays,
}: AdminTrendChartProps) => {
  const option = useMemo<EChartsOption>(() => ({
    color: [CHART_COLORS.primary],
    textStyle: {
      fontFamily: CHART_FONT,
      color: CHART_COLORS.foreground,
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: CHART_COLORS.card,
      borderColor: CHART_COLORS.border,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: CHART_COLORS.foreground,
        fontSize: 11,
        fontFamily: CHART_FONT,
      },
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: CHART_COLORS.border,
          type: 'dashed',
        },
      },
      extraCssText:
        'border-radius:6px;box-shadow:0 8px 24px rgba(37,29,24,0.10);',
      formatter: (params: TopLevelFormatterParams) => {
        const list = Array.isArray(params) ? params : [params];
        const point = list[0];
        if (!point) {
          return '';
        }
        return [
          `<div style="font-size:11px;color:${CHART_COLORS.muted}">${point.name}</div>`,
          `<div style="margin-top:3px;font-size:12px;font-weight:600;color:${CHART_COLORS.foreground}">查询 ${String(point.value ?? 0)} 次</div>`,
        ].join('');
      },
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 12,
      data: ['查询次数'],
      textStyle: {
        color: CHART_COLORS.muted,
        fontSize: 11,
        fontFamily: CHART_FONT,
      },
    },
    grid: {
      left: 8,
      right: 18,
      top: 16,
      bottom: 56,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trend.map((point) => point.date),
      axisLine: { lineStyle: { color: CHART_COLORS.border } },
      axisTick: { show: false },
      axisLabel: {
        color: CHART_COLORS.muted,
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
        color: CHART_COLORS.muted,
        fontSize: 10,
        fontFamily: CHART_FONT,
      },
      splitLine: {
        lineStyle: { color: CHART_COLORS.border },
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
        data: trend.map((point) => point.queryCount),
        lineStyle: {
          width: 2,
          color: CHART_COLORS.primary,
        },
        itemStyle: {
          color: CHART_COLORS.primary,
          borderColor: CHART_COLORS.card,
          borderWidth: 2,
        },
        areaStyle: {
          color: CHART_COLORS.primary,
          opacity: 0.08,
        },
        emphasis: {
          focus: 'series',
        },
      },
    ],
  }), [trend]);

  const hasData = trend.some((point) => point.queryCount > 0);

  return (
    <Card className="rounded-lg border-border bg-card shadow-sm">
      <CardHeader className="space-y-1 p-5 pb-0">
        <h2 className="font-display text-base font-semibold">
          近 {rangeDays} 天查询趋势
        </h2>
        <p className="text-[11px] leading-5 text-muted-foreground">
          按北京时间归日，含成功与失败
        </p>
      </CardHeader>
      <CardContent className="p-5 pt-3">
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
      </CardContent>
    </Card>
  );
};

export default AdminTrendChart;
