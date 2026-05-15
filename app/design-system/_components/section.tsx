import { cn } from '@/packages/ui/utils';

interface SectionProps extends React.ComponentProps<'section'> {
  artboard: string;
  tier: string;
  title: string;
  description?: string;
}

export function Section({
  artboard,
  tier,
  title,
  description,
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <section
      id={artboard.toLowerCase()}
      className={cn(
        'border-t border-border scroll-mt-16 first:border-t-0',
        className
      )}
      {...props}
    >
      <div className="px-8 lg:px-12 py-16 lg:py-20 max-w-7xl mx-auto">
        <header className="flex flex-col gap-3 mb-12">
          <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            <span>{artboard}</span>
            <span className="h-px w-3 bg-hairline" />
            <span>{tier}</span>
          </div>
          <h2 className="font-heading text-4xl lg:text-5xl tracking-tight text-foreground">
            {title}
          </h2>
          {description && (
            <p className="text-sm text-muted-foreground max-w-2xl">
              {description}
            </p>
          )}
        </header>
        <div className="space-y-12">{children}</div>
      </div>
    </section>
  );
}

interface SubSectionProps extends React.ComponentProps<'div'> {
  label: string;
  caption?: string;
}

export function SubSection({
  label,
  caption,
  className,
  children,
  ...props
}: SubSectionProps) {
  return (
    <div className={cn('space-y-4', className)} {...props}>
      <div className="flex items-baseline gap-3">
        <h3 className="text-lg font-medium text-foreground">{label}</h3>
        {caption && (
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            {caption}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
