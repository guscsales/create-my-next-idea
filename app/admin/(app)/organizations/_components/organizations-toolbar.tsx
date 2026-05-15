'use client';

import { SearchIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/packages/plugins/i18n';
import { inputVariants } from '@/packages/ui/core-components/input';
import { cn } from '@/packages/ui/utils';

interface OrganizationsToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
}

export function OrganizationsToolbar({
  search,
  onSearchChange
}: OrganizationsToolbarProps) {
  const { t } = useI18n();
  const [localSearch, setLocalSearch] = useState(search);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setLocalSearch(value);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      onSearchChange(value);
    }, 300);
  }

  return (
    <div className="relative w-full sm:max-w-64">
      <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
      <input
        type="text"
        placeholder={t('admin_orgs_search_placeholder')}
        value={localSearch}
        onChange={handleSearchChange}
        className={cn(inputVariants({ size: 'sm' }), 'pl-8')}
      />
    </div>
  );
}
