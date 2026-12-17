import {
  resolveBaseAPI,
  getParticipantByToken,
  reloadParticipantWithFollowups,
  notifyParticipantUpdate,
  PARTICIPANT_REFRESH_WARNING,
  triggerNotificationBanner,
  escapeHTML,
  isCollectionActivity,
  getFirstSscRound,
} from '../src/utils.js';
import fieldMapping from '../src/fieldToConceptIdMapping.js';
import {
  installFirebaseStub,
  setupTestEnvironment,
  teardownTestEnvironment,
  mockApi,
  jsonResponse,
  expectConsole,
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

    it('throws without fetching when participantToken is missing', async () => {
      const fetchSpy = mockApi({});
      await expect(getParticipantByToken('')).rejects.toThrow('Participant token is required');
      await expect(getParticipantByToken(null)).rejects.toThrow('Participant token is required');
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['HTTP 503 with message', () => jsonResponse({ message: 'Service down' }, { status: 503 }), 'Service down'],
      ['HTTP 503 without message', () => jsonResponse({}, { status: 503 }), 'Unable to fetch participant data'],
      ['HTTP 200 with error code', () => jsonResponse({ code: 500, message: 'Bad lookup' }), 'Bad lookup'],
      ['HTTP 200 with error code and no message', () => jsonResponse({ code: 404 }), 'Unable to fetch participant data'],
      ['empty data array', () => jsonResponse({ code: 200, data: [] }), 'Found 0 participants. Expected one.'],
      ['non-array data', () => jsonResponse({ code: 200, data: null }), 'Found 0 participants. Expected one.'],
      ['multiple participants', () => jsonResponse({ code: 200, data: [{ token: 'a' }, { token: 'b' }] }), 'Found 2 participants. Expected one.'],
    ])('rejects when lookup returns %s', async (_label, responseFactory, expectedMessage) => {
      mockApi({ 'GET getFilteredParticipants': responseFactory });
      await expect(getParticipantByToken('participant-token')).rejects.toThrow(expectedMessage);
    });
  });

  describe('reloadParticipantWithFollowups', () => {
    it('returns the reloaded participant with followups when lookup succeeds', async () => {
      const actionParticipant = { token: 'participant-token', name: 'Old' };
      const reloaded = {
        token: 'participant-token',
        name: 'New',
        followups: [{ [fieldMapping.followups.activityRound]: 'A1' }],
      };
      mockApi({
        'GET getFilteredParticipants': () => jsonResponse({ code: 200, data: [reloaded] }),
      });

      await expect(reloadParticipantWithFollowups(actionParticipant)).resolves.toEqual(reloaded);
    });

    it('strips stale followups without mutating the input object when reload fails', async () => {
      const staleFollowups = [{ [fieldMapping.followups.activityRound]: 'A1' }];
      const actionParticipant = {
        token: 'participant-token',
        Connect_ID: 'CONN001',
        followups: staleFollowups,
      };
      mockApi({
        'GET getFilteredParticipants': () => jsonResponse({ message: 'Lookup failed' }, { status: 503 }),
      });
      expectConsole('error', /^Unable to reload follow-up data\. Using the action response\./);

      const result = await reloadParticipantWithFollowups(actionParticipant);

      expect(result).toEqual({ token: 'participant-token', Connect_ID: 'CONN001' });
      expect(result).not.toHaveProperty('followups');
      expect(actionParticipant.followups).toBe(staleFollowups);
    });

    it('returns nullish input when reload fails for missing participant', async () => {
      expectConsole('error', /^Unable to reload follow-up data\. Using the action response\./, 2);

      await expect(reloadParticipantWithFollowups(null)).resolves.toBeNull();
      await expect(reloadParticipantWithFollowups(undefined)).resolves.toBeUndefined();
    });
  });

  describe('notifyParticipantUpdate', () => {
    beforeEach(() => {
      document.body.innerHTML = '<div id="alert_placeholder"></div>';
    });

    it.each([
      ['empty followups array', { followups: [] }],
      ['non-empty followups array', { followups: [{ [fieldMapping.followups.activityRound]: 'A1' }] }],
    ])('renders success banner when participant has %s', (_label, participant) => {
      notifyParticipantUpdate(participant, 'Saved cleanly.');

      const alert = document.querySelector('.alert-success');
      expect(alert).not.toBeNull();
      expect(alert.textContent).toContain('Saved cleanly.');
      expect(document.querySelector('.alert-warning')).toBeNull();
    });

    it.each([
      ['missing followups', { token: 't1' }],
      ['non-array followups', { followups: null }],
      ['null participant', null],
    ])('renders warning banner when participant has %s', (_label, participant) => {
      notifyParticipantUpdate(participant, 'Saved cleanly.');

      const alert = document.querySelector('.alert-warning');
      expect(alert).not.toBeNull();
      expect(alert.textContent).toContain(PARTICIPANT_REFRESH_WARNING);
      expect(document.querySelector('.alert-success')).toBeNull();
    });
  });

  describe('isCollectionActivity', () => {
    it('identifies SSC and ABC as collection activities and excludes standalone surveys', () => {
      const f = fieldMapping.followups;
      expect(isCollectionActivity({ [f.activityType]: f.SSC })).toBe(true);
      expect(isCollectionActivity({ [f.activityType]: f.ABC })).toBe(true);
      expect(isCollectionActivity({ [f.activityType]: f.abridgedCovidSurvey })).toBe(false);
      expect(isCollectionActivity({ [f.activityType]: f.oralGutHealthSurvey })).toBe(false);
      expect(isCollectionActivity({ [f.activityType]: 999999999 })).toBe(false);
      expect(isCollectionActivity(null)).toBe(false);
      expect(isCollectionActivity(undefined)).toBe(false);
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

    it('falls back to legacy participant.followup only for SSC at A1', () => {
      const f = fieldMapping.followups;
      expect(getFirstSscRound({
        followup: { [f.activityType]: f.SSC, [f.activityRound]: 'A1' },
      })).toBe('A1');
      expect(getFirstSscRound({
        followup: { [f.activityType]: f.SSC, [f.activityRound]: 'A2' },
      })).toBeNull();
      expect(getFirstSscRound({
        followup: { [f.activityType]: f.oralGutHealthSurvey, [f.activityRound]: 'A1' },
      })).toBeNull();
      expect(getFirstSscRound(null)).toBeNull();
    });
  });
});
