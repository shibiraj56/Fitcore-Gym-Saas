import React from 'react';
import { formatCurrency } from '../../utils/formatters';

export interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  fill?: string;
  dataKey?: string;
  payload?: {
    name?: string;
    amount?: number;
    value?: number;
    fill?: string;
    color?: string;
    deficit?: boolean;
    [key: string]: any;
  };
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
  valueFormatter?: (val: number) => string;
  unitLabel?: string;
}

export const GymStackChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  valueFormatter = (v: number) => formatCurrency(v),
  unitLabel,
}) => {
  if (!active || !payload || !payload.length) return null;

  const item = payload[0];
  const itemPayload = item.payload || {};
  const rawValue =
    typeof item.value === 'number'
      ? item.value
      : typeof itemPayload.amount === 'number'
      ? itemPayload.amount
      : typeof itemPayload.value === 'number'
      ? itemPayload.value
      : Number(item.value || 0);

  const title = label || item.name || itemPayload.name || 'Metric';
  const color = itemPayload.fill || itemPayload.color || item.color || '#10B981';
  const isNegative = rawValue < 0;

  return (
    <div
      className="gymstack-chart-tooltip fitcore-chart-tooltip rounded-xl p-3 pointer-events-none select-none transition-shadow"
      style={{
        backgroundColor: '#201D2B',
        color: '#F5F3FF',
        border: '1px solid #302B3C',
        borderRadius: '10px',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.5)',
        minWidth: '130px',
      }}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="font-semibold text-xs text-white leading-tight">
          {title}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-surface-border">
        <span className="gymstack-tooltip-count fitcore-tooltip-count text-[11px] font-medium text-navy-400">
          {unitLabel || (isNegative ? 'Deficit' : 'Amount')}:
        </span>
        <span
          className={`font-mono text-xs font-bold ${
            isNegative ? 'text-rose-400' : 'text-emerald-400'
          }`}
        >
          {valueFormatter(rawValue)}
        </span>
      </div>

      {isNegative && (
        <div className="mt-1 text-[10px] text-rose-400 font-semibold">
          Operational Deficit
        </div>
      )}
    </div>
  );
};
