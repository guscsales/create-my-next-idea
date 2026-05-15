'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/packages/ui/app-components/data-table';
import { cn } from '@/packages/ui/utils';
import { Section, SubSection } from '../_components/section';

type SampleUser = {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatarBg: 'dark' | 'slate';
  emailStatus: 'verified' | 'pending';
  status: 'active' | 'pending';
  updated: string;
};

const SAMPLE_USERS: SampleUser[] = [
  {
    id: '1',
    name: 'Gustavo Sales',
    email: 'gus@example.com',
    initials: 'GS',
    avatarBg: 'dark',
    emailStatus: 'verified',
    status: 'active',
    updated: '04/13 · 8:06 PM'
  },
  {
    id: '2',
    name: 'Maya Costa',
    email: 'maya@studiosolar.io',
    initials: 'MC',
    avatarBg: 'slate',
    emailStatus: 'pending',
    status: 'active',
    updated: '04/12 · 11:24 AM'
  },
  {
    id: '3',
    name: 'Lior Avraham',
    email: 'lior@northbeam.co',
    initials: 'LA',
    avatarBg: 'dark',
    emailStatus: 'verified',
    status: 'active',
    updated: '04/11 · 3:18 PM'
  },
  {
    id: '4',
    name: 'Priya Nair',
    email: 'priya@penmark.io',
    initials: 'PN',
    avatarBg: 'slate',
    emailStatus: 'verified',
    status: 'pending',
    updated: '04/10 · 9:42 AM'
  },
  {
    id: '5',
    name: 'Tomás Ribeiro',
    email: 'tomas@orquidea.co',
    initials: 'TR',
    avatarBg: 'dark',
    emailStatus: 'pending',
    status: 'active',
    updated: '04/09 · 7:01 PM'
  }
];

function UserCell({ user }: { user: SampleUser }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={cn(
          'flex items-center justify-center size-7 rounded-[0.4375rem] shrink-0',
          user.avatarBg === 'dark'
            ? 'bg-[#18191B]'
            : 'bg-[var(--color-cmni-slate)]'
        )}
      >
        <span className="font-sans font-semibold text-[0.625rem] leading-3 text-[#F8F9FA]">
          {user.initials}
        </span>
      </div>
      <div className="flex flex-col gap-[0.0625rem]">
        <span className="font-sans font-semibold text-[0.8125rem] leading-4 text-foreground">
          {user.name}
        </span>
        <span className="font-sans text-xs leading-4 text-muted-foreground">
          {user.email}
        </span>
      </div>
    </div>
  );
}

function StatusPill({
  tone,
  label
}: {
  tone: 'success' | 'neutral';
  label: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full py-0.5 px-[0.4375rem] gap-[0.3125rem]',
        tone === 'success'
          ? 'bg-badge-pill-success-bg'
          : 'bg-badge-pill-neutral-bg'
      )}
    >
      <span
        className={cn(
          'w-[0.3125rem] h-[0.3125rem] inline-block rounded-full shrink-0',
          tone === 'success'
            ? 'bg-badge-pill-success-dot'
            : 'bg-badge-pill-neutral-dot'
        )}
      />
      <span
        className={cn(
          'font-sans font-semibold text-[0.625rem] leading-3 uppercase tracking-[0.12em]',
          tone === 'success'
            ? 'text-badge-pill-success-fg'
            : 'text-badge-pill-neutral-fg'
        )}
      >
        {label}
      </span>
    </span>
  );
}

const COLUMNS: ColumnDef<SampleUser>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    enableSorting: true,
    cell: ({ row }) => <UserCell user={row.original} />
  },
  {
    accessorKey: 'emailStatus',
    header: 'Email status',
    cell: ({ row }) => (
      <StatusPill
        tone={row.original.emailStatus === 'verified' ? 'success' : 'neutral'}
        label={row.original.emailStatus}
      />
    )
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <StatusPill
        tone={row.original.status === 'active' ? 'success' : 'neutral'}
        label={row.original.status}
      />
    )
  },
  {
    accessorKey: 'updated',
    header: 'Updated',
    cell: ({ row }) => (
      <span className="font-mono text-xs leading-4 text-foreground">
        {row.original.updated}
      </span>
    )
  }
];

function SearchToolbar() {
  return (
    <div className="flex items-center w-full">
      <label className="flex items-center grow max-w-[16.25rem] rounded-[0.4375rem] py-1.5 px-2.5 gap-2 bg-card border border-border focus-within:border-foreground transition-colors">
        <SearchIcon
          className="size-3.5 text-[var(--input-icon-fg)] shrink-0"
          strokeWidth={2}
        />
        <input
          type="text"
          placeholder="Search…"
          className="grow bg-transparent font-sans text-[0.8125rem] leading-4 text-foreground placeholder:text-muted-foreground outline-none"
        />
      </label>
    </div>
  );
}

export function A22DataTable() {
  const [page, setPage] = useState(1);

  return (
    <Section
      artboard="A22"
      tier="Atomic"
      title="Data Table"
      description="data-table.tsx · 7 visual zones · cell types · empty / loading / error rows."
    >
      <SubSection
        label="Default"
        caption="toolbar · header · 5 rows · pagination footer"
      >
        <div data-a22-cell="default" className="max-w-5xl">
          <DataTable
            columns={COLUMNS}
            data={SAMPLE_USERS}
            toolbar={<SearchToolbar />}
            pagination={{
              page,
              pageSize: 5,
              total: 24,
              totalPages: 3
            }}
            onPageChange={setPage}
          />
        </div>
      </SubSection>

      <SubSection label="Empty" caption="no matches · dashed-border card">
        <div data-a22-cell="empty" className="max-w-5xl">
          <DataTable
            columns={COLUMNS}
            data={[]}
            toolbar={<SearchToolbar />}
            emptyTitle="No matches"
            emptyDescription="Try a different search or clear filters."
          />
        </div>
      </SubSection>

      <SubSection
        label="Error"
        caption="couldn't load · tinted destructive surface"
      >
        <div data-a22-cell="error" className="max-w-5xl">
          <DataTable
            columns={COLUMNS}
            data={[]}
            toolbar={<SearchToolbar />}
            error={{
              title: "Couldn't load users",
              description: "We're retrying — last error 04/13 8:06 PM."
            }}
          />
        </div>
      </SubSection>

      <SubSection
        label="Loading"
        caption="8 placeholder rows · matches column widths"
      >
        <div data-a22-cell="loading" className="max-w-5xl">
          <DataTable
            columns={COLUMNS}
            data={[]}
            toolbar={<SearchToolbar />}
            isLoading
          />
        </div>
      </SubSection>
    </Section>
  );
}
