import { SenderRule, EmailSummary, ClassificationResult } from '../common/types';

/**
 * Extract the raw email address from a "From" header value.
 * Handles formats like:
 *   "John Doe <john@example.com>"  → "john@example.com"
 *   "john@example.com"             → "john@example.com"
 */
export function extractEmail(from: string): string {
  const match = from.match(/<([^>]+)>/);
  return (match ? match[1] : from).trim().toLowerCase();
}

/**
 * Match an email address against a sender rule pattern.
 * Patterns can be:
 *   - Full address: "noreply@github.com" matches exactly
 *   - Domain:       "@github.com" matches any address at that domain
 */
export function matchesRule(email: string, pattern: string): boolean {
  const normalizedPattern = pattern.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedPattern.startsWith('@')) {
    return normalizedEmail.endsWith(normalizedPattern);
  }

  return normalizedEmail === normalizedPattern;
}

/**
 * Classify emails using sender-based rules.
 * Returns results only for emails that match a rule — unmatched emails are skipped.
 */
export function classifyEmails(
  rules: SenderRule[],
  emails: EmailSummary[],
): ClassificationResult[] {
  const results: ClassificationResult[] = [];

  for (const email of emails) {
    const senderEmail = extractEmail(email.from);

    for (const rule of rules) {
      if (matchesRule(senderEmail, rule.pattern)) {
        results.push({ emailId: email.id, label: rule.label });
        break; // first matching rule wins
      }
    }
  }

  return results;
}
