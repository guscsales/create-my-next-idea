'use client';

import { add, sub } from 'date-fns';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { Calendar } from '@/packages/ui/core-components/calendar';
import { InputDatePicker } from '@/packages/ui/core-components/input-date-picker';
import { InputDateTimePicker } from '@/packages/ui/core-components/input-date-time-picker';
import { Section, SubSection } from '../_components/section';

export function A05Pickers() {
  const form = useForm<{ date: Date; dateTime: Date | undefined }>({
    defaultValues: {
      date: new Date(2026, 4, 14),
      dateTime: undefined
    }
  });

  const calendarLimitations = useMemo(() => {
    const today = new Date();
    return {
      startMonth: sub(today, { years: 20 }),
      endMonth: add(today, { years: 10 })
    };
  }, []);

  return (
    <Section
      artboard="A05.3"
      tier="Atomic"
      title="Pickers"
      description="input-date-picker.tsx · input-date-time-picker.tsx · calendar.tsx"
    >
      <SubSection
        label="Date picker"
        caption="closed trigger · click to open popover"
      >
        <div
          className="flex flex-col gap-1.5 w-64"
          data-a05-cell="pickers/date"
        >
          <InputDatePicker
            name="date"
            control={form.control}
            label="Publish date"
            placeholder="Pick a date"
          />
        </div>
      </SubSection>

      <SubSection
        label="Date-time picker"
        caption="closed trigger · click to open · time row inline"
      >
        <div
          className="flex flex-col gap-1.5 w-64"
          data-a05-cell="pickers/date-time"
        >
          <InputDateTimePicker
            name="dateTime"
            control={form.control}
            label="Publish date & time"
            placeholder="Pick a date and time"
          />
        </div>
      </SubSection>

      <SubSection
        label="Calendar primitive"
        caption="standalone · always-visible · today (circle) + selected (square)"
      >
        <div data-a05-cell="pickers/calendar">
          <Calendar
            mode="single"
            captionLayout="dropdown"
            selected={new Date(2026, 4, 14)}
            startMonth={calendarLimitations.startMonth}
            endMonth={calendarLimitations.endMonth}
            className="w-64"
          />
        </div>
      </SubSection>
    </Section>
  );
}
