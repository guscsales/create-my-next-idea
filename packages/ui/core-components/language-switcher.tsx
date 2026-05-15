'use client';

import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { cn } from '../utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from './dropdown-menu';

export type LanguageSwitcherOption = {
  value: string;
  label: string;
  abbreviation: string;
};

type Props = {
  locale: string;
  onLocaleChange: (locale: string) => void;
  options: LanguageSwitcherOption[];
  className?: string;
  triggerClassName?: string;
};

export function LanguageSwitcher({
  locale,
  onLocaleChange,
  options,
  className,
  triggerClassName
}: Props) {
  const currentLabel =
    options.find((o) => o.value === locale)?.abbreviation ?? locale;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
          triggerClassName
        )}
      >
        <span className="uppercase">{currentLabel}</span>
        <ChevronDownIcon className="size-4 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn('min-w-40', className)}>
        {options.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            onClick={() => onLocaleChange(opt.value)}
            className="flex items-center justify-between gap-2"
          >
            <span>{opt.label}</span>
            {opt.value === locale && (
              <CheckIcon className="size-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
