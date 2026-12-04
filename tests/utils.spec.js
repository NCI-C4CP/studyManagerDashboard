import { resolveBaseAPI, getParticipantByToken, triggerNotificationBanner, escapeHTML, getFirstSscRound } from '../src/utils.js';
import fieldMapping from '../src/fieldToConceptIdMapping.js';
import {
  installFirebaseStub,
  setupTestEnvironment,
  teardownTestEnvironment,
  mockApi,
  jsonResponse,
} from './helpers.js';

describe('utils', () => {
  beforeEach(() => {
    setupTestEnvironment();
    installFirebaseStub();
  });

  afterEach(() => {
    teardownTestEnvironment();
  });

  describe('baseAPI resolution', () => {
    it('returns prod endpoint when host matches prod', () => {
      expect(resolveBaseAPI('dashboard-myconnect.cancer.gov'))
        .toBe('https://api-myconnect.cancer.gov');
    });

    it('returns stage endpoint when host matches stage', () => {
      expect(resolveBaseAPI('dashboard-myconnect-stage.cancer.gov'))
        .toBe('https://api-myconnect-stage.cancer.gov');
    });

    it('defaults to dev endpoint otherwise', () => {
      expect(resolveBaseAPI('example.com'))
        .toBe('https://us-central1-nih-nci-dceg-connect-dev.cloudfunctions.net');
    });

    it('uses the localApiBaseUrl override on localhost', () => {
      localStorage.setItem('localApiBaseUrl', 'http://localhost:8080');
      expect(resolveBaseAPI('localhost:5500')).toBe('http://localhost:8080');
      expect(resolveBaseAPI('127.0.0.1:5500')).toBe('http://localhost:8080');
    });

    it('ignores the localApiBaseUrl override on non-local hosts', () => {
      localStorage.setItem('localApiBaseUrl', 'http://localhost:8080');
      expect(resolveBaseAPI('dashboard-myconnect.cancer.gov'))
        .toBe('https://api-myconnect.cancer.gov');
      expect(resolveBaseAPI('nci-c4cp.github.io'))
        .toBe('https://us-central1-nih-nci-dceg-connect-dev.cloudfunctions.net');
    });
  });

  describe('escapeHTML', () => {
    it('escapes special HTML characters', () => {
      const input = '<script>alert("xss")</script> & "quote"';
      const expected = '&lt;script&gt;alert("xss")&lt;/script&gt; &amp; "quote"';
      expect(escapeHTML(input)).toBe(expected);
    });
  });

  describe('getParticipantByToken', () => {
    it('returns the enriched participant from the dashboard API', async () => {
      const participant = {
        token: 'participant-token',
        followups: [{ [fieldMapping.followups.activityRound]: 'A1' }],
      };
      const fetchSpy = mockApi({
        'GET getFilteredParticipants': () => jsonResponse({ code: 200, data: [participant] }),
      });

      await expect(getParticipantByToken('participant-token')).resolves.toEqual(participant);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('api=getFilteredParticipants&token=participant-token'),
        expect.objectContaining({
          method: 'GET',
          headers: { Authorization: 'Bearer fake-id-token' },
        }),
      );

    });
  });

  describe('triggerNotificationBanner', () => {
    beforeEach(() => {
      document.body.innerHTML = '<div id="alert_placeholder"></div>';
    });

    it('renders a success message', () => {
      triggerNotificationBanner('Operation successful', 'success');
      const alert = document.querySelector('.alert-success');
      expect(alert).not.toBeNull();
      expect(alert.textContent).toContain('Operation successful');
    });

    it('escapes HTML in the message', () => {
      triggerNotificationBanner('<b>Danger</b> <script>alert(1)</script>', 'danger');
      const alert = document.querySelector('.alert-danger');
      expect(alert.innerHTML).toContain('&lt;b&gt;Danger&lt;/b&gt; &lt;script&gt;alert(1)&lt;/script&gt;');
      expect(alert.querySelector('b')).toBeNull();
    });

    it('preserves <br> tags in the message', () => {
      triggerNotificationBanner('Line 1<br>Line 2<br />Line 3', 'info');
      const alert = document.querySelector('.alert-info');
      expect(alert.innerHTML).toContain('Line 1<br>Line 2<br>Line 3');
      expect(alert.querySelectorAll('br')).toHaveLength(2);
    });

    it('escapes content between <br> tags', () => {
      triggerNotificationBanner('<i>Line 1</i><br><b>Line 2</b>', 'warning');
      const alert = document.querySelector('.alert-warning');
      expect(alert.innerHTML).toContain('&lt;i&gt;Line 1&lt;/i&gt;<br>&lt;b&gt;Line 2&lt;/b&gt;');
    });
  });

  describe('getFirstSscRound', () => {
    it('ignores malformed SSC rounds and returns the lowest numeric A# round ahead of A10', () => {
      const f = fieldMapping.followups;
      expect(getFirstSscRound({
        followups: [
          { [f.activityType]: f.SSC, [f.activityRound]: undefined },
          { [f.activityType]: f.SSC, [f.activityRound]: 'A0' },
          { [f.activityType]: f.SSC, [f.activityRound]: 'invalid' },
          { [f.activityType]: f.SSC, [f.activityRound]: 'A10' },
          { [f.activityType]: f.oralGutHealthSurvey, [f.activityRound]: 'A1' },
          { [f.activityType]: f.SSC, [f.activityRound]: 'A3' },
        ],
      })).toBe('A3');
      expect(getFirstSscRound({
        followups: [{ [f.activityType]: f.SSC, [f.activityRound]: 'invalid' }],
      })).toBeNull();
    });
  });
});
