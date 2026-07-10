'use client';

import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGFM from 'remark-gfm';

interface MarkdownProps {
  content: string;
  className?: string;
}

export function Markdown({ content, className = '' }: MarkdownProps) {
  return (
    <div
      className={`
      prose prose-invert max-w-none

      /* Headings */
      prose-headings:font-sans
      prose-headings:font-bold
      prose-headings:text-foreground
      prose-headings:tracking-tight

      prose-h1:text-2xl
      prose-h1:sm:text-3xl
      prose-h1:mt-8
      prose-h1:mb-6

      prose-h2:text-xl
      prose-h2:sm:text-2xl
      prose-h2:mt-10
      prose-h2:mb-4
      prose-h2:border-none
      prose-h2:pb-2

      prose-h3:text-lg
      prose-h3:sm:text-xl
      prose-h3:mt-8
      prose-h3:mb-3

      /* Paragraphs */
      prose-p:font-sans
      prose-p:text-foreground
      prose-p:leading-relaxed
      prose-p:mb-4
      prose-p:text-sm
      prose-p:sm:text-base

      /* Links */
      prose-a:text-highlight
      prose-a:no-underline
      prose-a:break-all
      prose-a:border-b
      prose-a:border-highlight/50
      prose-a:hover:border-highlight
      prose-a:transition-colors
      prose-a:duration-200

      /* Strong/Bold */
      prose-strong:text-foreground
      prose-strong:font-bold

      /* Emphasis/Italic */
      prose-em:text-foreground/80
      prose-em:italic

      /* Inline Code */
      prose-code:text-highlight
      prose-code:bg-muted/50
      prose-code:px-1.5
      prose-code:py-0.5
      prose-code:rounded-sm
      prose-code:text-sm
      prose-code:before:content-none
      prose-code:after:content-none
      prose-code:font-mono

      /* Code Blocks */
      prose-pre:bg-muted/20
      prose-pre:border
      prose-pre:border-muted-foreground/20
      prose-pre:rounded-none
      prose-pre:p-4
      prose-pre:overflow-x-auto
      prose-pre:text-sm

      /* Lists */
      prose-ol:font-sans
      prose-ol:text-foreground
      prose-ol:text-sm
      prose-ol:sm:text-base
      prose-ol:pl-8
      prose-ol:mb-4
      prose-ol:ml-4

      prose-ul:font-sans
      prose-ul:text-foreground
      prose-ul:text-sm
      prose-ul:sm:text-base
      prose-ul:pl-8
      prose-ul:mb-4
      prose-ul:ml-4

      prose-li:marker:text-highlight
      prose-li:mb-2
      prose-li:leading-relaxed
      prose-li:pl-2
      [&_li:has(input[type=checkbox])]:list-none
      [&_li:has(input[type=checkbox])]:pl-0
      [&_ul:has(li>input[type=checkbox])]:pl-3
      [&_ul:has(li>input[type=checkbox])]:ml-0

      /* Blockquotes */
      prose-blockquote:border-l-2
      prose-blockquote:border-highlight
      prose-blockquote:pl-4
      prose-blockquote:italic
      prose-blockquote:text-muted-foreground
      prose-blockquote:my-6
      prose-blockquote:font-mono

      /* Horizontal Rules */
      prose-hr:border-muted-foreground/20
      prose-hr:my-8

      /* Images */
      prose-img:border
      prose-img:border-muted-foreground/20
      prose-img:rounded-none

      /* Tables */
      prose-table:font-sans
      prose-table:text-sm
      prose-table:border
      prose-table:border-muted-foreground/20

      prose-th:border
      prose-th:border-muted-foreground/20
      prose-th:px-4
      prose-th:py-2
      prose-th:bg-muted/30
      prose-th:text-foreground
      prose-th:font-bold

      prose-td:border
      prose-td:border-muted-foreground/20
      prose-td:px-4
      prose-td:py-2
      prose-td:text-foreground

      ${className}
    `}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGFM]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="min-w-full">{children}</table>
            </div>
          ),
          a: ({ href, children, node: _node, ...props }) => {
            if (href?.startsWith('/')) {
              return (
                <Link href={href} {...props}>
                  {children}
                </Link>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                {...props}
              >
                {children}
              </a>
            );
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
