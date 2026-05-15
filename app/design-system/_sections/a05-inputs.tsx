'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Input } from '@/packages/ui/core-components/input';
import { InputAutoComplete } from '@/packages/ui/core-components/input-auto-complete';
import { InputNumber } from '@/packages/ui/core-components/input-number';
import { InputPhoneNumber } from '@/packages/ui/core-components/input-phone-number';
import { InputTransparent } from '@/packages/ui/core-components/input-transparent';
import { Section, SubSection } from '../_components/section';

const SIZES = [
  { id: 'sm', label: 'sm · 30', placeholder: 'Small input' },
  { id: 'md', label: 'md · 34', placeholder: 'Default size' },
  { id: 'lg', label: 'lg · 44', placeholder: 'Large input' }
] as const;

const STATES = [
  {
    id: 'default',
    label: 'Default',
    caption: 'border #E1E4E8 · bg #FFFFFF'
  },
  {
    id: 'hover',
    label: 'Hover',
    caption: 'border #B5BAC2 · cursor pointer'
  },
  {
    id: 'focus',
    label: 'Focus',
    caption: 'border #18191B · ring #18191B1A 3px'
  },
  {
    id: 'error',
    label: 'Error',
    caption: 'border #C24E3A · helper text in red below'
  },
  {
    id: 'readonly',
    label: 'Readonly',
    caption: 'bg #F8F9FA · text full · cursor default · selectable'
  },
  {
    id: 'disabled',
    label: 'Disabled',
    caption: 'bg #F2F3F5 · text #B5BAC2 · cursor not-allowed'
  }
] as const;

const CITY_OPTIONS = [
  { value: 'sao-paulo', label: 'São Paulo, BR' },
  { value: 'sao-pancracio', label: 'São Pancrácio, BR' },
  { value: 'rio-de-janeiro', label: 'Rio de Janeiro, BR' },
  { value: 'belo-horizonte', label: 'Belo Horizonte, BR' }
];

function CellLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[0.6875rem] leading-[0.875rem] font-medium text-[var(--input-text)]">
      {children}
    </span>
  );
}

function CellCaption({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="text-[0.625rem] leading-[0.75rem] font-mono text-[#8A847C] dark:text-[#A8A29B] block"
      style={{ whiteSpace: 'pre-wrap' }}
    >
      {children}
    </span>
  );
}

function StateCell({ state }: { state: (typeof STATES)[number] }) {
  const baseStyle = 'w-[121px]';
  let inputNode: React.ReactNode;

  switch (state.id) {
    case 'default':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          className={baseStyle}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
    case 'hover':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          className={`${baseStyle} !border-[var(--input-border-hover)]`}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
    case 'focus':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          className={`${baseStyle} !border-[var(--input-border-focus)] !shadow-[0_0_0_0.1875rem_var(--input-focus-ring)]`}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
    case 'error':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          aria-invalid
          className={baseStyle}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
    case 'readonly':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          readOnly
          className={baseStyle}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
    case 'disabled':
      inputNode = (
        <Input
          defaultValue="Create My Next Idea"
          disabled
          className={baseStyle}
          data-a05-cell={`states/${state.id}-input`}
        />
      );
      break;
  }

  return (
    <div
      className="flex flex-col gap-1.5 w-[121px]"
      data-a05-cell={`states/${state.id}`}
    >
      <CellLabel>{state.label}</CellLabel>
      {inputNode}
      <CellCaption>{state.caption}</CellCaption>
    </div>
  );
}

function SizeCell({ size }: { size: (typeof SIZES)[number] }) {
  const widthMap = { sm: 200, md: 220, lg: 240 } as const;
  return (
    <div
      className="flex flex-col gap-2"
      data-a05-cell={`sizes/${size.id}`}
      style={{ width: `${widthMap[size.id]}px` }}
    >
      <span className="text-[0.5625rem] leading-[0.75rem] font-mono font-medium uppercase tracking-[0.16em] text-[var(--input-helper-fg)]">
        {size.label}
      </span>
      <Input
        size={size.id}
        placeholder={size.placeholder}
        data-a05-cell={`sizes/${size.id}-input`}
      />
    </div>
  );
}

function SpecializedRow1() {
  const form = useForm({ defaultValues: { posts: 3 } });
  const [phone, setPhone] = useState('+55 (11) 98765-4321');
  const [city, setCity] = useState<string[]>(['sao-paulo']);

  return (
    <div className="grid grid-cols-3 gap-[0.875rem] max-w-[800px] items-start">
      <div
        className="flex flex-col gap-1.5"
        data-a05-cell="specialized/input-number"
      >
        <CellLabel>Posts per week</CellLabel>
        <InputNumber
          name="posts"
          control={form.control}
          numberProps={{
            allowNegative: false,
            decimalScale: 0
          }}
        />
      </div>
      <div
        className="flex flex-col gap-1.5"
        data-a05-cell="specialized/input-phone-number"
      >
        <CellLabel>Phone</CellLabel>
        <InputPhoneNumber
          value={phone}
          onChange={setPhone}
          defaultCountryCode="+55"
        />
      </div>
      <div
        className="flex flex-col gap-1.5"
        data-a05-cell="specialized/input-auto-complete"
      >
        <CellLabel>City</CellLabel>
        <InputAutoComplete
          options={CITY_OPTIONS}
          selectedValues={city}
          onSelect={(value) => setCity([value])}
          placeholder="Search city"
        />
      </div>
    </div>
  );
}

function SpecializedRow2() {
  const [title, setTitle] = useState('How AI rewrites SEO');
  return (
    <div
      className="flex flex-col gap-1.5"
      data-a05-cell="specialized/input-transparent"
    >
      <CellLabel>Inline title</CellLabel>
      <InputTransparent
        size="lg"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
    </div>
  );
}

export function A05Inputs() {
  return (
    <Section
      artboard="A05"
      tier="Atomic"
      title="Inputs"
      description="input.tsx · sm · md · lg · with label · error · helper · after-slot"
    >
      <SubSection
        label="States"
        caption="md size · default · hover · focus · error · readonly · disabled"
      >
        <div className="flex flex-wrap items-start gap-x-6 gap-y-8">
          {STATES.map((s) => (
            <StateCell key={s.id} state={s} />
          ))}
        </div>
      </SubSection>

      <SubSection label="Sizes" caption="sm/30 · md/34 · lg/44">
        <div className="flex flex-wrap items-end gap-6">
          {SIZES.map((s) => (
            <SizeCell key={s.id} size={s} />
          ))}
        </div>
      </SubSection>

      <SubSection
        label="Compositions"
        caption="real-world examples · helper · error · hide+copy after-slot"
      >
        <div className="flex flex-wrap items-start gap-8">
          <div
            className="flex flex-col gap-1.5"
            data-a05-cell="compositions/workspace-name"
            style={{ width: '256px' }}
          >
            <Input
              label="With helper text"
              defaultValue="Create My Next Idea"
              helperText="Used in URLs and email subject lines."
            />
          </div>
          <div
            className="flex flex-col gap-1.5"
            data-a05-cell="compositions/email"
            style={{ width: '256px' }}
          >
            <Input
              label="With error text"
              defaultValue="guscsales@"
              error="Enter a valid email address."
            />
          </div>
          <div
            className="flex flex-col gap-1.5"
            data-a05-cell="compositions/api-key"
            style={{ width: '256px' }}
          >
            <Input
              label="With show/hide and copy"
              defaultValue="sk_live_abcdefghijklmn"
              type="text"
              withHide
              withCopy
              helperText="w/ hide + copy after-slot."
            />
          </div>
        </div>
      </SubSection>

      <SubSection
        label="Specialized inputs"
        caption="input-number · input-phone-number · input-auto-complete · input-transparent"
      >
        <div className="flex flex-col gap-8">
          <SpecializedRow1 />
          <SpecializedRow2 />
        </div>
      </SubSection>
    </Section>
  );
}
