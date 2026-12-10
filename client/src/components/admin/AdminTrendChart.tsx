import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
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

const AdminTrendChart = ({
  trend,
  rangeDays,
}: AdminTrendChartProps) => {
  const option = useMemo<EChartsOption>(() => {
    const colors = readChartColors();
    return {
      color: [colors.primary],
      tooltip: { trigger: 'axis' },
      legend: {
        bottom: 0,
        data: ['查询次数'],
        textStyle: { color: colors.muted, fontSize: 11 },
        itemWidth: 12,
        itemHeight: 8,
      },
      grid: {
        left: 8,
        right: 16,
        top: 18,
        bottom: 36,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: trend.map((point) => point.date),
        axisLine: { lineStyle: { color: colors.border } },
        axisTick: { show: false },
        axisLabel: {
          color: colors.muted,
          fontSize: 10,
          hideOverlap: true,
        },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: colors.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: colors.border } },
      },
      series: [
        {
          name: '查询次数',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 5,
          data: trend.map((point) => point.queryCount),
          lineStyle: { width: 2 },
          itemStyle: { borderWidth: 2 },
          areaStyle: { opacity: 0.08 },
        },
      ],
    };
  }, [trend]);

  const hasData = trend.some((point) => point.queryCount > 0);

  return (
    <Card className="rounded-md border-card-border bg-card shadow-sm">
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

function readChartColors(): {
  primary: string;
  muted: string;
  border: string;
} {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary:
      styles.getPropertyValue('--chart-1').trim() || '#b45309',
    muted:
      styles.getPropertyValue('--muted-foreground').trim() ||
      '#6b5e52',
    border: styles.getPropertyValue('--border').trim() || '#e7ded0',
  };
}

export default AdminTrendChart;
