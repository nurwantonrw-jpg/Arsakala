import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { ObligationCategory } from '../types/app';
import { ObligationText } from './StatusText';

interface PageHeaderProps {
  breadcrumbs: string[];
  title: string;
  description: string;
  obligation?: ObligationCategory;
  actions?: React.ReactNode;
}

export function PageHeader({ breadcrumbs, title, description, obligation, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 border-b border-slate-200 pb-5 dark:border-slate-800">
      <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        {breadcrumbs.map((b, idx) => (
          <React.Fragment key={b + idx}>
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
            <span className={idx === breadcrumbs.length - 1 ? 'font-medium text-slate-700 dark:text-slate-200' : ''}>
              {b}
            </span>
          </React.Fragment>
        ))}
      </nav>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
          {obligation && (
            <div className="mt-1.5">
              <ObligationText category={obligation} />
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>
    </div>
  );
}
