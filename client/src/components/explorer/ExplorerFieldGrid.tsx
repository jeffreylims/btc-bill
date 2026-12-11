import type { ReactNode } from 'react';

export interface ExplorerField {
  label: string;
  value: ReactNode;
  wide?: boolean;
}

interface ExplorerFieldGridProps {
  fields: ExplorerField[];
}

export const ExplorerFieldGrid = ({ fields }: ExplorerFieldGridProps) => {
  return (
    <dl className="sheet grid grid-cols-1 gap-x-6 gap-y-4 p-5 sm:grid-cols-2 md:p-6">
      {fields.map((field) => (
        <div
          key={field.label}
          className={field.wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}
        >
          <dt className="text-[11px] text-muted-foreground">{field.label}</dt>
          <dd className="mt-1 break-words text-[13px] text-foreground">
            {field.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};
