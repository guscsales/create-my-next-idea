'use client';

import type React from 'react';
import { useForm } from 'react-hook-form';
import { InputMultiSelect } from '@/packages/ui/core-components/input-multi-select';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/packages/ui/core-components/select';
import { Textarea } from '@/packages/ui/core-components/textarea';
import { Section, SubSection } from '../_components/section';

const ORG_OPTIONS = [
  { value: 'cmni', label: 'Create My Next Idea' },
  { value: 'northbean', label: 'Northbean' },
  { value: 'solarpath', label: 'Solarpath' },
  { value: 'mossline', label: 'Mossline' },
  { value: 'northwind', label: 'Northwind' },
  { value: 'glasshaus', label: 'Glasshaus' }
];

function CellColumn({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 w-[11.8125rem] shrink-0">
      {children}
    </div>
  );
}

function EyebrowLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[0.625rem] leading-3 font-semibold uppercase tracking-[0.16em] text-[var(--input-helper-fg)]">
      {children}
    </span>
  );
}

export function A05Composite() {
  const { control } = useForm({
    defaultValues: { orgs: ['cmni', 'northbean'] }
  });

  return (
    <Section
      artboard="A05.6"
      tier="Composite"
      title="Composite controls"
      description="textarea.tsx · select.tsx · input-multi-select.tsx — multi-line, dropdown, and chip patterns reusing the input foundation"
    >
      <SubSection
        label="Composite"
        caption="textarea · select (default + two-line) · input-multi-select with chip wrap"
      >
        <div className="flex flex-wrap items-start gap-x-[0.875rem] gap-y-5">
          <CellColumn>
            <span className="text-[0.75rem] leading-4 font-medium text-[var(--input-text)]">
              Notes
            </span>
            <Textarea
              id="ds-composite-notes"
              defaultValue="Mention pages this user owns, or any pre-launch context worth keeping next to the profile."
            />
          </CellColumn>

          <CellColumn>
            <EyebrowLabel>Organizations</EyebrowLabel>
            <InputMultiSelect
              name="orgs"
              control={control}
              options={ORG_OPTIONS}
              placeholder="Add more…"
            />
          </CellColumn>

          <CellColumn>
            <span className="text-[0.75rem] leading-4 font-medium text-[var(--input-text)]">
              Role
            </span>
            <Select defaultValue="admin">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
          </CellColumn>

          <CellColumn>
            <span className="text-[0.75rem] leading-4 font-medium text-[var(--input-text)]">
              Send contact to
            </span>
            <Select defaultValue="gus">
              <SelectTrigger>
                <SelectValue asChild>
                  <span className="flex flex-col items-start min-w-0 !gap-0.5">
                    <span className="text-[0.8125rem] leading-4 font-medium text-[var(--input-text)]">
                      Gustavo Sales
                    </span>
                    <span className="text-[0.75rem] leading-[0.875rem] text-[var(--input-helper-fg)]">
                      gus@example.com
                    </span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gus" description="gus@example.com">
                  Gustavo Sales
                </SelectItem>
                <SelectItem value="ops" description="ops@example.com">
                  Operations
                </SelectItem>
              </SelectContent>
            </Select>
          </CellColumn>
        </div>
      </SubSection>
    </Section>
  );
}
