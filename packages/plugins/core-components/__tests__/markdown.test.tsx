// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Markdown } from '../markdown';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} data-next-link="true" {...rest}>
      {children}
    </a>
  )
}));

describe('Markdown', () => {
  describe('basic rendering', () => {
    it('renders a paragraph', () => {
      render(<Markdown content="Hello world" />);
      expect(screen.getByText('Hello world')).toBeInTheDocument();
    });

    it('renders headings', () => {
      render(<Markdown content={'## Section Title'} />);
      expect(
        screen.getByRole('heading', { level: 2, name: 'Section Title' })
      ).toBeInTheDocument();
    });

    it('renders bold text', () => {
      render(<Markdown content="This is **bold** text." />);
      const bold = document.querySelector('strong');
      expect(bold).toBeInTheDocument();
      expect(bold?.textContent).toBe('bold');
    });

    it('renders italic text', () => {
      render(<Markdown content="This is _italic_ text." />);
      const em = document.querySelector('em');
      expect(em).toBeInTheDocument();
      expect(em?.textContent).toBe('italic');
    });

    it('renders a link', () => {
      render(<Markdown content="[Visit](https://example.com)" />);
      const link = screen.getByRole('link', { name: 'Visit' });
      expect(link).toHaveAttribute('href', 'https://example.com');
    });

    it('renders inline code', () => {
      render(<Markdown content="Use `const x = 1`." />);
      const code = document.querySelector('code');
      expect(code).toBeInTheDocument();
      expect(code?.textContent).toBe('const x = 1');
    });

    it('renders a code block', () => {
      render(<Markdown content={'```ts\nconst x = 1;\n```'} />);
      const pre = document.querySelector('pre');
      expect(pre).toBeInTheDocument();
      expect(pre?.textContent).toContain('const x = 1;');
    });

    it('renders a blockquote', () => {
      render(<Markdown content="> A wise quote." />);
      const blockquote = document.querySelector('blockquote');
      expect(blockquote).toBeInTheDocument();
      expect(blockquote?.textContent).toContain('A wise quote.');
    });

    it('renders a horizontal rule', () => {
      render(<Markdown content={'Line one\n\n---\n\nLine two'} />);
      expect(document.querySelector('hr')).toBeInTheDocument();
    });
  });

  describe('GFM extensions', () => {
    it('renders an unordered list', () => {
      render(<Markdown content={'- Alpha\n- Beta\n- Gamma'} />);
      const items = screen.getAllByRole('listitem');
      expect(items).toHaveLength(3);
      expect(items[0].textContent).toBe('Alpha');
    });

    it('renders an ordered list', () => {
      render(<Markdown content={'1. First\n2. Second'} />);
      const list = document.querySelector('ol');
      expect(list).toBeInTheDocument();
      const items = screen.getAllByRole('listitem');
      expect(items).toHaveLength(2);
    });

    it('renders a GFM table', () => {
      const md = '| A | B |\n|---|---|\n| 1 | 2 |';
      render(<Markdown content={md} />);
      expect(document.querySelector('table')).toBeInTheDocument();
      expect(screen.getByText('A')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    it('renders task list checkboxes', () => {
      render(<Markdown content={'- [ ] Pending\n- [x] Done'} />);
      const checkboxes = document.querySelectorAll('input[type="checkbox"]');
      expect(checkboxes).toHaveLength(2);
      expect(checkboxes[0]).not.toBeChecked();
      expect(checkboxes[1]).toBeChecked();
    });
  });

  describe('sanitization', () => {
    it('strips <script> tags', () => {
      render(
        <Markdown content={'<script>alert("xss")</script>\n\nSafe text.'} />
      );
      expect(document.querySelector('script')).not.toBeInTheDocument();
      expect(screen.getByText('Safe text.')).toBeInTheDocument();
    });

    it('strips javascript: href from links', () => {
      render(<Markdown content={'[click me](javascript:alert(1))'} />);
      const link = screen.queryByRole('link');
      // rehype-sanitize removes javascript: hrefs — link is either absent or href is stripped
      if (link) {
        expect(link).not.toHaveAttribute(
          'href',
          expect.stringContaining('javascript:')
        );
      }
    });

    it('strips inline event handlers', () => {
      render(<Markdown content={'<img src="x" onerror="alert(1)" />'} />);
      const img = document.querySelector('img');
      if (img) {
        expect(img).not.toHaveAttribute('onerror');
      }
    });

    it('strips <iframe> tags', () => {
      render(
        <Markdown
          content={'<iframe src="https://evil.com"></iframe>\n\nContent.'}
        />
      );
      expect(document.querySelector('iframe')).not.toBeInTheDocument();
    });

    it('strips <style> tags', () => {
      render(
        <Markdown
          content={'<style>body { display: none }</style>\n\nContent.'}
        />
      );
      expect(document.querySelector('style')).not.toBeInTheDocument();
    });

    it('preserves safe HTML elements like strong and em', () => {
      render(<Markdown content={'**bold** and _italic_'} />);
      expect(document.querySelector('strong')).toBeInTheDocument();
      expect(document.querySelector('em')).toBeInTheDocument();
    });
  });

  describe('link rendering — internal vs external', () => {
    it('renders relative href as a Next Link without target=_blank', () => {
      render(<Markdown content="[Blog](/blog/foo)" />);
      const link = screen.getByRole('link', { name: 'Blog' });
      expect(link).toHaveAttribute('href', '/blog/foo');
      expect(link).toHaveAttribute('data-next-link', 'true');
      expect(link).not.toHaveAttribute('target', '_blank');
    });

    it('renders absolute https href with target=_blank and rel=noopener noreferrer', () => {
      render(<Markdown content="[Notion](https://notion.so)" />);
      const link = screen.getByRole('link', { name: 'Notion' });
      expect(link).toHaveAttribute('href', 'https://notion.so');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).not.toHaveAttribute('data-next-link');
    });

    it('renders mailto: as external', () => {
      render(<Markdown content="[Email](mailto:hi@example.com)" />);
      const link = screen.getByRole('link', { name: 'Email' });
      expect(link).toHaveAttribute('href', 'mailto:hi@example.com');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  describe('className prop', () => {
    it('appends the custom className to the wrapper', () => {
      const { container } = render(
        <Markdown content="Hello" className="custom-class" />
      );
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });
});
