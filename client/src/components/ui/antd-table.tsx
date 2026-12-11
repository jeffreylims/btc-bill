import type { ReactNode } from 'react';

/**
 * 轻量表格兼容层：替代 antd 的 Table / TableColumnsType，
 * 只实现后台页面用到的列与渲染能力，不引入 antd 重型依赖。
 */

export interface TableColumn<T> {
  title: ReactNode;
  key?: string;
  /** 取值字段名；操作列等无取值列可省略 */
  dataIndex?: keyof T & string;
  width?: number | string;
  fixed?: 'left' | 'right';
  align?: 'left' | 'right' | 'center';
  render?: (value: unknown, record: T, index: number) => ReactNode;
}

export type TableColumnsType<T> = TableColumn<T>[];

interface TableProps<T> {
  columns: TableColumn<T>[];
  dataSource: T[];
  rowKey: keyof T & string;
  loading?: boolean;
  scroll?: { x?: number; y?: number };
  locale?: { emptyText?: ReactNode };
  pagination?: boolean;
  className?: string;
}

const alignClass = (align?: 'left' | 'right' | 'center'): string => {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
};

function Table<T>({
  columns,
  dataSource,
  rowKey,
  scroll,
  locale,
  className,
}: TableProps<T>): ReactNode {
  const empty = dataSource.length === 0;

  const body = empty ? (
    <div className="py-12">{locale?.emptyText}</div>
  ) : (
    <table className="w-full border-collapse text-[12px]">
      <thead>
        <tr>
          {columns.map((col, index) => (
            <th
              key={index}
              style={{ width: col.width }}
              className={`bg-secondary/55 px-3 py-2 font-medium text-muted-foreground ${alignClass(col.align)}`}
            >
              {col.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {dataSource.map((record, rowIndex) => (
          <tr key={String(record[rowKey])} className="border-b border-border/40">
            {columns.map((col, colIndex) => {
              const raw = col.dataIndex ? record[col.dataIndex] : undefined;
              const value =
                col.render != null
                  ? col.render(raw, record, rowIndex)
                  : (raw as ReactNode);
              return (
                <td
                  key={colIndex}
                  style={{ width: col.width }}
                  className={`px-3 py-2 align-middle ${alignClass(col.align)}`}
                >
                  {value as ReactNode}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div
      className={className}
      style={{ maxHeight: scroll?.y, overflowX: scroll?.x ? 'auto' : undefined }}
    >
      {body}
    </div>
  );
}

export { Table };
