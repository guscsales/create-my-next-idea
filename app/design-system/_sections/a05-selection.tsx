'use client';

import type React from 'react';
import { Checkbox } from '@/packages/ui/core-components/checkbox';
import {
  RadioGroup,
  RadioGroupItem
} from '@/packages/ui/core-components/radio-group';
import { Switch } from '@/packages/ui/core-components/switch';
import { Section, SubSection } from '../_components/section';

function CellLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[0.8125rem] leading-4 font-medium text-foreground">
      {children}
    </span>
  );
}

function ErrorLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[0.8125rem] leading-4 font-medium text-input-helper-error-fg">
      {children}
    </span>
  );
}

function ColumnHeader({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[0.5625rem] leading-3 font-mono font-medium uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </span>
  );
}

function Row({
  control,
  label,
  cell
}: {
  control: React.ReactNode;
  label: React.ReactNode;
  cell: string;
}) {
  return (
    <div className="flex items-center gap-2.5" data-a05-cell={cell}>
      {control}
      {label}
    </div>
  );
}

export function A05Selection() {
  return (
    <Section
      artboard="A05.4"
      tier="Atomic"
      title="Selection"
      description="switch.tsx · checkbox.tsx · radio-group.tsx"
    >
      <SubSection
        label="Selection"
        caption="switch · checkbox · radio · 16px controls · static surfaces in dark"
      >
        <div className="flex flex-wrap items-start gap-x-8 gap-y-6">
          <div className="flex flex-col gap-3" data-a05-cell="selection/switch">
            <ColumnHeader>Switch</ColumnHeader>
            <Row
              cell="selection/switch-on"
              control={<Switch defaultChecked />}
              label={<CellLabel>On</CellLabel>}
            />
            <Row
              cell="selection/switch-off"
              control={<Switch />}
              label={<CellLabel>Off</CellLabel>}
            />
            <Row
              cell="selection/switch-disabled"
              control={<Switch disabled />}
              label={<CellLabel>Disabled</CellLabel>}
            />
          </div>

          <div
            className="flex flex-col gap-3"
            data-a05-cell="selection/checkbox"
          >
            <ColumnHeader>Checkbox</ColumnHeader>
            <Row
              cell="selection/checkbox-checked"
              control={<Checkbox defaultChecked />}
              label={<CellLabel>Checked</CellLabel>}
            />
            <Row
              cell="selection/checkbox-unchecked"
              control={<Checkbox />}
              label={<CellLabel>Unchecked</CellLabel>}
            />
            <Row
              cell="selection/checkbox-indeterminate"
              control={<Checkbox checked="indeterminate" />}
              label={<CellLabel>Indeterminate</CellLabel>}
            />
            <Row
              cell="selection/checkbox-error"
              control={<Checkbox aria-invalid />}
              label={<ErrorLabel>Error</ErrorLabel>}
            />
          </div>

          <div className="flex flex-col gap-3" data-a05-cell="selection/radio">
            <ColumnHeader>Radio</ColumnHeader>
            <RadioGroup defaultValue="selected" className="flex flex-col gap-3">
              <Row
                cell="selection/radio-selected"
                control={<RadioGroupItem value="selected" />}
                label={<CellLabel>Selected</CellLabel>}
              />
              <Row
                cell="selection/radio-unselected"
                control={<RadioGroupItem value="unselected" />}
                label={<CellLabel>Unselected</CellLabel>}
              />
              <Row
                cell="selection/radio-disabled"
                control={<RadioGroupItem value="disabled" disabled />}
                label={<CellLabel>Disabled</CellLabel>}
              />
            </RadioGroup>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
