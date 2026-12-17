import { describe, expect, it } from 'vitest';
import {
  getEmailTemplateFormatFromInput,
  getSchemaHtmlStr,
} from '../src/storeNotifications.js';

describe('notification schema recipient query mode', () => {
  it('shows the condition builder by default', () => {
    const html = getSchemaHtmlStr();

    expect(html).toContain('id="conditionsQueryMode" value="conditions" checked');
    expect(html).toContain('id="conditionsQuerySection" class=""');
    expect(html).toContain('id="rawSqlQuerySection" class="d-none"');
    expect(html).toContain('id="participantFieldsSection" class=""');
  });

  it('shows and safely renders a saved full SQL query', () => {
    const html = getSchemaHtmlStr({
      rawSql: 'SELECT token FROM `Connect.activitiesTracking` WHERE activityRound = "A1"',
    });

    expect(html).toContain('id="rawSqlQueryMode" value="rawSql" checked');
    expect(html).toContain('id="conditionsQuerySection" class="d-none"');
    expect(html).toContain('id="rawSqlQuerySection" class=""');
    expect(html).toContain('id="participantFieldsSection" class="d-none"');
    expect(html).toContain('SELECT token FROM `Connect.activitiesTracking`');
  });

  it('selects HTML for a saved HTML template', () => {
    document.body.innerHTML = getSchemaHtmlStr({
      emailTemplateFormat: 'html',
      email: { english: { subject: '', body: '' } },
    });

    expect(getEmailTemplateFormatFromInput()).toBe('html');
  });

  it('defaults to show Markdown for a spec without a saved template format', () => {
    document.body.innerHTML = getSchemaHtmlStr({
      email: { english: { subject: '', body: '' } },
    });

    expect(getEmailTemplateFormatFromInput()).toBe('markdown');
  });

  it('defaults to HTML for legacy HTML categories without a saved template format', () => {
    for (const category of ['newsletter', 'eNewsletter', 'anniversaryNewsletter']) {
      document.body.innerHTML = getSchemaHtmlStr({
        category,
        email: { english: { subject: '', body: '' } },
      });

      expect(getEmailTemplateFormatFromInput()).toBe('html');
    }
  });

  it('returns HTML when the HTML template format is selected', () => {
    document.body.innerHTML = getSchemaHtmlStr({
      email: { english: { subject: '', body: '' } },
    });
    document.getElementById('emailTemplateFormatHtml').checked = true;

    expect(getEmailTemplateFormatFromInput()).toBe('html');
  });

  it('requires text in rendered SMS body inputs', () => {
    document.body.innerHTML = getSchemaHtmlStr({
      notificationType: ['sms'],
      sms: { english: { body: '' } },
    });

    expect(document.getElementById('englishSmsBody').required).toBe(true);
  });

  it('requires text in rendered email subject and body inputs', () => {
    document.body.innerHTML = getSchemaHtmlStr({
      notificationType: ['email'],
      email: { english: { subject: '', body: '' } },
    });

    expect(document.getElementById('englishEmailSubject').required).toBe(true);
    expect(document.getElementById('englishEmailBody').required).toBe(true);
  });
});
