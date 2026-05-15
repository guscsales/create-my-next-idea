import { BlurText } from '@/packages/ui/core-components/blur-text';
import { BrailleLoader } from '@/packages/ui/core-components/braille-loader';
import { Clipboard } from '@/packages/ui/core-components/clipboard';
import { CountUp } from '@/packages/ui/core-components/count-up';
import { cn } from '@/packages/ui/utils';
import { Section, SubSection } from '../_components/section';

interface UtilityCellProps extends React.ComponentProps<'div'> {
  eyebrow: string;
}

function UtilityCell({
  eyebrow,
  className,
  children,
  ...props
}: UtilityCellProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-[0.625rem] gap-1.5 bg-popover border border-border p-3.5 min-w-[12.5rem]',
        className
      )}
      {...props}
    >
      <span className="text-[0.5625rem] leading-3 tracking-[0.16em] uppercase font-semibold text-text-tertiary">
        {eyebrow}
      </span>
      {children}
    </div>
  );
}

export function A16Utilities() {
  return (
    <Section
      artboard="A16"
      tier="Atomic · Utilities"
      title="Utilities"
      description="clipboard.tsx · braille-loader.tsx · count-up.tsx · blur-text.tsx"
    >
      <SubSection
        label="clipboard.tsx"
        caption="copy-to-clipboard button · CopyIcon → CheckIcon · 2s reset"
      >
        <UtilityCell eyebrow="CLIPBOARD.TSX" className="max-w-[20rem]">
          <div className="flex items-center gap-2">
            <Clipboard
              value="npm install create-my-next-idea"
              variant="secondary"
              size="icon-sm"
            />
            <span className="font-mono text-[0.8125rem] leading-4 text-muted-foreground truncate">
              npm install create-my-next-idea
            </span>
          </div>
        </UtilityCell>
      </SubSection>

      <SubSection
        label="braille-loader.tsx"
        caption="rotating braille glyphs · 80ms frame · 10 frames"
      >
        <UtilityCell eyebrow="BRAILLE-LOADER.TSX" className="max-w-[20rem]">
          <div className="flex items-center gap-2">
            <BrailleLoader
              size="lg"
              className="leading-5 font-medium text-foreground"
            />
            <span className="text-[0.8125rem] leading-4 text-muted-foreground">
              Generating draft…
            </span>
          </div>
        </UtilityCell>
      </SubSection>

      <SubSection
        label="count-up.tsx"
        caption="spring-animated number · useInView · separator support"
      >
        <UtilityCell eyebrow="COUNT-UP.TSX" className="max-w-[20rem]">
          <div className="flex items-baseline gap-1.5">
            <CountUp
              to={12847}
              separator=","
              className="text-[2rem] leading-9 tracking-[-0.02em] font-semibold text-foreground"
            />
            <span className="text-xs leading-4 font-medium text-success">
              +18%
            </span>
          </div>
          <span className="text-[0.6875rem] leading-[0.875rem] text-muted-foreground">
            monthly visitors · animated
          </span>
        </UtilityCell>
      </SubSection>

      <SubSection
        label="blur-text.tsx"
        caption="word-by-word blur reveal · IntersectionObserver"
      >
        <UtilityCell eyebrow="BLUR-TEXT.TSX" className="max-w-[20rem]">
          <BlurText
            text="Create My Next Idea writes for you"
            animateBy="words"
            className="font-['Source_Serif_4',ui-serif,serif] italic text-[1.375rem] leading-[1.625rem] tracking-[-0.01em] text-foreground"
          />
          <span className="text-[0.6875rem] leading-[0.875rem] text-muted-foreground">
            word-by-word reveal animation
          </span>
        </UtilityCell>
      </SubSection>
    </Section>
  );
}
