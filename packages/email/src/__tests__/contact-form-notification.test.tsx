import { render } from '@react-email/components';
import { describe, expect, it } from 'vitest';
import ContactFormNotificationEmail from '../templates/contact-templates/contact-form-notification';

const defaultProps = {
  organizationName: 'Create My Next Idea',
  fullName: 'John Doe',
  phoneNumber: '+1 (555) 123-4567',
  email: 'john@example.com',
  subject: 'Partnership Inquiry',
  message: 'I would like to discuss a potential partnership opportunity.'
};

describe('ContactFormNotificationEmail', () => {
  it('renders heading text', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('New Contact Form Submission');
  });

  it('renders organization name', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Create My Next Idea');
  });

  it('renders full name', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('John Doe');
  });

  it('renders email address', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('john@example.com');
  });

  it('renders phone number', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('+1 (555) 123-4567');
  });

  it('renders subject', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Partnership Inquiry');
  });

  it('renders message', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain(
      'I would like to discuss a potential partnership opportunity.'
    );
  });

  it('renders preview text with sender name and subject', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('New message from John Doe: Partnership Inquiry');
  });

  it('renders plain text version with all fields', async () => {
    const text = await render(
      <ContactFormNotificationEmail {...defaultProps} />,
      { plainText: true }
    );

    expect(text).toContain('John Doe');
    expect(text).toContain('john@example.com');
    expect(text).toContain('+1 (555) 123-4567');
    expect(text).toContain('Partnership Inquiry');
    expect(text).toContain(
      'I would like to discuss a potential partnership opportunity.'
    );
  });

  it('renders farewell and signature from base layout', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Best regards,');
    expect(html).toContain('Create My Next Idea Team');
  });

  it('renders Create My Next Idea logo from base layout', async () => {
    const html = await render(
      <ContactFormNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('cmni-logo-light.png');
    expect(html).toContain('Create My Next Idea Logo');
  });
});
