import { describe, it, expect } from 'vitest';
import { extractEmail, matchesRule, classifyEmails } from '../src/background/classifier';
import { EmailSummary, SenderRule } from '../src/common/types';

describe('extractEmail', () => {
  it('should extract email from "Name <email>" format', () => {
    expect(extractEmail('John Doe <john@example.com>')).toBe('john@example.com');
  });

  it('should handle plain email address', () => {
    expect(extractEmail('john@example.com')).toBe('john@example.com');
  });

  it('should normalize to lowercase', () => {
    expect(extractEmail('John@Example.COM')).toBe('john@example.com');
  });

  it('should handle extra whitespace', () => {
    expect(extractEmail('  john@example.com  ')).toBe('john@example.com');
  });
});

describe('matchesRule', () => {
  it('should match exact email address', () => {
    expect(matchesRule('noreply@github.com', 'noreply@github.com')).toBe(true);
  });

  it('should match domain pattern', () => {
    expect(matchesRule('someone@linkedin.com', '@linkedin.com')).toBe(true);
  });

  it('should not match different domain', () => {
    expect(matchesRule('someone@gmail.com', '@linkedin.com')).toBe(false);
  });

  it('should not match partial domain', () => {
    expect(matchesRule('someone@notlinkedin.com', '@linkedin.com')).toBe(false);
  });

  it('should be case-insensitive', () => {
    expect(matchesRule('Noreply@GitHub.com', 'noreply@github.com')).toBe(true);
  });
});

describe('classifyEmails', () => {
  const rules: SenderRule[] = [
    { pattern: 'noreply@github.com', label: 'Github' },
    { pattern: '@linkedin.com', label: 'LinkedIn' },
    { pattern: '@amazon.com', label: 'Amazon' },
  ];

  const emails: EmailSummary[] = [
    { id: '1', from: 'GitHub <noreply@github.com>', subject: 'PR Review', snippet: '...' },
    { id: '2', from: 'jobs@linkedin.com', subject: 'New job', snippet: '...' },
    { id: '3', from: 'friend@gmail.com', subject: 'Hey', snippet: '...' },
    { id: '4', from: 'ship@amazon.com', subject: 'Your order', snippet: '...' },
  ];

  it('should classify matching emails', () => {
    const results = classifyEmails(rules, emails);
    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ emailId: '1', label: 'Github' });
    expect(results[1]).toEqual({ emailId: '2', label: 'LinkedIn' });
    expect(results[2]).toEqual({ emailId: '4', label: 'Amazon' });
  });

  it('should skip emails with no matching rule', () => {
    const results = classifyEmails(rules, emails);
    const ids = results.map((r) => r.emailId);
    expect(ids).not.toContain('3'); // friend@gmail.com has no rule
  });

  it('should return empty for no rules', () => {
    const results = classifyEmails([], emails);
    expect(results).toHaveLength(0);
  });

  it('should return empty for no emails', () => {
    const results = classifyEmails(rules, []);
    expect(results).toHaveLength(0);
  });

  it('should use first matching rule', () => {
    const overlappingRules: SenderRule[] = [
      { pattern: 'noreply@github.com', label: 'Github Notifications' },
      { pattern: '@github.com', label: 'Github General' },
    ];
    const results = classifyEmails(overlappingRules, [emails[0]]);
    expect(results[0].label).toBe('Github Notifications');
  });
});
