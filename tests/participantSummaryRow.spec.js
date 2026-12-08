import fieldMapping from '../src/fieldToConceptIdMapping.js';
import { expectConsole } from './helpers.js';
import {
  getSurveyStatus,
  biospecimenStatus,
  consentHandler,
  hipaaHandler,
  userProfile,
  verificationStatus,
  baselineBOHSurvey,
  baselineCOVIDSurvey,
  baselinePromisSurvey,
  dhqSurvey,
  baselineBloodSample,
  baselineUrineSample,
  baselineResearchMouthwashSample,
  baselineHomeMouthwashSample,
  baselineMouthwashR1Sample,
  baselineMouthwashR2Sample,
  baselinePayment,
  baselinePhysActReport,
  dhq3Report,
  getKitShippedStatusDates,
  followupSummaryRows,
} from '../src/participantSummaryRow.js';

const formatDate = (iso) => {
  const date = new Date(iso);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${mm}/${dd}/${yyyy}`;
};

const buildParticipant = (overrides = {}) => ({
  [fieldMapping.refusalOptions]: {},
  ...overrides,
});

describe('participantSummaryRow', () => {
  describe('followupSummaryRows', () => {
    it('renders sample, survey, and payment rows from round-specific tracking data', () => {
      const followups = fieldMapping.followups;
      const participant = {
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.activityList]: [
            'Blood Collection',
            'Urine Collection',
            'Mouthwash Collection',
            'Blood/Urine/Mouthwash Survey',
            'Blood Urine Survey',
            'Payment',
          ],
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [{
            [fieldMapping.tubeConcepts.blood[0]]: {
              [followups.biospecimenTubeCollected]: fieldMapping.yes,
            },
            [followups.biospecimenCollectionTime]: '2026-03-15T12:00:00Z',
            [fieldMapping.collectionFinalizedTimestamp]: '2026-03-16T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenResearch,
          }],
          surveyTracking: [{
            [followups.surveyType]: followups.bloodUrineMouthwashSurvey,
            [followups.surveyStatus]: fieldMapping.surveyStatus.completed,
            [followups.surveySubmittedAt]: '2026-03-16T12:00:00Z',
          }, {
            [followups.surveyType]: 151522362,
            [followups.surveyStatus]: fieldMapping.surveyStatus.completed,
            [followups.surveySubmittedAt]: '2026-03-18T12:00:00Z',
          }],
          paymentTracking: [{
            [fieldMapping.eligiblePaymentRoundTimestamp]: '2026-03-15T12:00:00Z',
            [fieldMapping.paymentIssued]: fieldMapping.yes,
            [fieldMapping.datePaymentIssued]: '2026-03-17T12:00:00Z',
            [fieldMapping.paymentChosen]: 'Amazon',
          }],
        }],
      };

      const html = followupSummaryRows(participant);

      expect(html).toContain('<td>A1</td>');
      expect(html).toContain('<td>SSC</td>');
      expect(html).toContain('class="row-color-followup-dark"');
      expect(html).toContain('<td>Blood</td>');
      expect(html).toContain('<td>Collected</td>');
      expect(html).toContain('<td>Urine</td>');
      expect(html).toContain('<td>Not Collected</td>');
      expect(html).toContain('<td>Research B/U/M</td>');
      expect(html).toContain('<td>Submitted</td>');
      expect(html).toContain('<td>Menstrual Cycle</td>');
      expect(html).toMatch(/<td>Menstrual Cycle<\/td>\s*<td>Submitted<\/td>\s*<td>03\/18\/2026<\/td>/);
      expect(html).toContain('Eligibility End Date: 03/01/2027');
      expect(html).toContain('Issued on 03/17/2026');
    });

    it('uses the earliest finalized specimen record and the scenario-specific date source', () => {
      const followups = fieldMapping.followups;
      const collectedTube = { [followups.biospecimenTubeCollected]: fieldMapping.yes };
      const html = followupSummaryRows({
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [{
            [fieldMapping.tubeConcepts.blood[0]]: collectedTube,
            [followups.biospecimenCollectionTime]: '2026-03-20T12:00:00Z',
            [fieldMapping.collectionFinalizedTimestamp]: '2026-03-21T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenClinical,
          }, {
            [fieldMapping.tubeConcepts.blood[0]]: collectedTube,
            [followups.biospecimenCollectionTime]: '2026-03-10T12:00:00Z',
            [fieldMapping.collectionFinalizedTimestamp]: '2026-03-11T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenResearch,
          }, {
            [fieldMapping.tubeConcepts.blood[0]]: collectedTube,
            [followups.biospecimenCollectionTime]: '2026-03-01T12:00:00Z',
            [fieldMapping.collectionFinalizedTimestamp]: '2026-03-02T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.no,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenResearch,
          }, {
            [fieldMapping.tubeConcepts.urine[0]]: collectedTube,
            [followups.biospecimenCollectionTime]: '2026-03-12T12:00:00Z',
            [fieldMapping.collectionFinalizedTimestamp]: '2026-03-13T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenClinical,
          }],
          collectionsTracking: [{
            [followups.collectionType]: followups.urine,
            [followups.sampleCollectedAt]: '2026-03-14T12:00:00Z',
          }, {
            [followups.collectionType]: followups.urine,
            [followups.sampleCollectedAt]: '2026-03-09T12:00:00Z',
          }],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });

      expect(html).toMatch(/<td>Blood<\/td>\s*<td>Collected<\/td>\s*<td>03\/10\/2026<\/td>\s*<td>Research<\/td>/);
      expect(html).toMatch(/<td>Urine<\/td>\s*<td>Collected<\/td>\s*<td>03\/09\/2026<\/td>\s*<td>Clinical<\/td>/);
      expect(html).not.toContain('03/01/2026');
    });

    it('uses collection data from a finalized collected tube without a finalization timestamp', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [{
            [fieldMapping.tubeConcepts.blood[0]]: {
              [followups.biospecimenTubeCollected]: fieldMapping.yes,
            },
            [followups.biospecimenCollectionTime]: '2026-03-15T12:00:00Z',
            [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
            [fieldMapping.biospecimenFlag]: fieldMapping.biospecimenResearch,
          }],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });

      expect(html).toMatch(/<td>Blood<\/td>\s*<td>Collected<\/td>\s*<td>03\/15\/2026<\/td>\s*<td>Research<\/td>/);
    });

    it('renders the eligibility end date without shifting its timezone offset', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.eligibilityEndAt]: '2027-10-19T23:59:59-04:00',
          biospecimen: [],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });

      expect(html).toContain('Eligibility End Date: 10/19/2027');
      expect(html).not.toContain('Eligibility End Date: 10/20/2027');
    });

    it('renders standard sample and survey rows regardless of the round activity list', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        followups: [{
          [followups.activityRound]: 'A2',
          [followups.activityType]: followups.ABC,
          [followups.activityList]: ['Blood Collection'],
          [followups.eligibilityEndAt]: '2028-03-01T00:00:00Z',
          biospecimen: [],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });

      expect(html).toContain('<td>ABC</td>');
      expect(html).toContain('<td>Blood</td>');
      expect(html).toContain('<td>Urine</td>');
      expect(html).toContain('<td>Research Mouthwash</td>');
      expect(html).toContain('<td>Clinical Blood/Urine</td>');
      expect(html).toContain('<td>Research B/U/M</td>');
      expect(html).toContain('<td>Menstrual Cycle</td>');
      expect(html).toContain('<td>Incentive</td>');
    });

    it('uses background colors based on activity-round parity', () => {
      const followups = fieldMapping.followups;
      const activity = round => ({
        [followups.activityRound]: round,
        [followups.activityType]: followups.SSC,
        [followups.activityList]: ['Blood Collection'],
        [followups.eligibilityEndAt]: '2028-03-01T00:00:00Z',
        biospecimen: [],
      });

      const html = followupSummaryRows({
        followups: [activity('A2'), activity('A3')],
      });

      expect(html).toMatch(/row-color-followup-light[\s\S]*?<td>A2<\/td>/);
      expect(html).toMatch(/row-color-followup-dark[\s\S]*?<td>A3<\/td>/);
    });

    it('reads follow-up sample refusal state from the participant record', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedFutureSamples]: fieldMapping.yes,
        },
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.activityList]: ['Blood Collection'],
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });

      expect(html).toMatch(/<td>Blood<\/td>[\s\S]*<td>Y<\/td>/);
    });

    it('marks every follow-up sample refused when all future activities are refused', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        [fieldMapping.refusedAllFutureActivities]: fieldMapping.yes,
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [],
          surveyTracking: [],
          paymentTracking: [],
        }],
      });
      const container = document.createElement('table');
      container.innerHTML = `<tbody>${html}</tbody>`;

      ['Blood', 'Urine', 'Research Mouthwash'].forEach(item => {
        const row = [...container.querySelectorAll('tr')]
          .find(element => element.cells[4]?.textContent === item);
        expect(row.cells[8].textContent).toBe('Y');
      });
    });

    it.each([
      ['all future surveys', {
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedFutureSurveys]: fieldMapping.yes,
        },
      }],
      ['all future activities', {
        [fieldMapping.refusedAllFutureActivities]: fieldMapping.yes,
      }],
    ])('marks every follow-up survey refused for %s', (_description, refusalData) => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        ...refusalData,
        followups: [{
          [followups.activityRound]: 'A1',
          [followups.activityType]: followups.SSC,
          [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
          biospecimen: [],
          surveyTracking: [{
            [followups.surveyType]: followups.menstrualCycleSurvey,
          }],
          paymentTracking: [],
        }],
      });
      const container = document.createElement('table');
      container.innerHTML = `<tbody>${html}</tbody>`;

      ['Clinical Blood/Urine', 'Research B/U/M', 'Menstrual Cycle'].forEach(item => {
        const row = [...container.querySelectorAll('tr')]
          .find(element => element.cells[4]?.textContent === item);
        expect(row.cells[8].textContent).toBe('Y');
      });
    });

    it('maps the first-SSC refusal to the first SSC round (even at A3) without affecting a later SSC round', () => {
      const followups = fieldMapping.followups;
      const html = followupSummaryRows({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.currentRoundCollection.firstSsc.refusal]: fieldMapping.yes,
        },
        followups: [
          {
            [followups.activityRound]: 'A1',
            [followups.activityType]: followups.abridgedCovidSurvey,
            [followups.eligibilityStartAt]: '2026-01-01T00:00:00-05:00',
          },
          {
            [followups.activityRound]: 'A3',
            [followups.activityType]: followups.SSC,
            [followups.activityList]: ['Blood Collection'],
            [followups.eligibilityEndAt]: '2027-03-01T00:00:00Z',
            biospecimen: [],
            surveyTracking: [],
            paymentTracking: [],
          },
          {
            [followups.activityRound]: 'A4',
            [followups.activityType]: followups.SSC,
            [followups.activityList]: ['Blood Collection'],
            [followups.eligibilityEndAt]: '2030-03-01T00:00:00Z',
            biospecimen: [],
            surveyTracking: [],
            paymentTracking: [],
          },
        ],
      });

      const table = document.createElement('table');
      table.innerHTML = `<tbody>${html}</tbody>`;
      const bloodRows = [...table.querySelectorAll('tr')].filter(row => row.cells[4]?.textContent === 'Blood');
      expect(bloodRows).toHaveLength(2);
      expect(bloodRows[0].cells[1].textContent).toBe('A3');
      expect(bloodRows[0].cells[8].textContent).toBe('Y');
      expect(bloodRows[1].cells[1].textContent).toBe('A4');
      expect(bloodRows[1].cells[8].textContent).toBe('N');
    });
  });

  describe('getSurveyStatus', () => {
    it('returns submitted metadata with formatted completion date', () => {
      const participant = {
        [fieldMapping.bohStatusFlag]: fieldMapping.submitted,
        [fieldMapping.bohCompletedDate1]: '2024-04-15T00:00:00Z',
      };

      const status = getSurveyStatus(participant, fieldMapping.bohStatusFlag);

      expect(status).toEqual({
        icon: 'fa-solid fa-check fa-2x',
        color: 'icon--success',
        itemStatus: 'Submitted',
        date: formatDate('2024-04-15T00:00:00Z'),
      });
    });

    it('returns started metadata with formatted start date', () => {
      const participant = {
        [fieldMapping.bloodUrineSurveyFlag]: fieldMapping.started,
        [fieldMapping.bloodUrineSurveyStartedDate]: '2024-01-05T12:00:00Z',
      };

      const status = getSurveyStatus(participant, fieldMapping.bloodUrineSurveyFlag);

      expect(status).toEqual({
        icon: 'fa-solid fa-hashtag fa-2x',
        color: 'icon--warning',
        itemStatus: 'Started',
        date: formatDate('2024-01-05T12:00:00Z'),
      });
    });

    it('returns N/A date when timestamps are missing for started/submitted', () => {
      const participant = {
        [fieldMapping.mouthwashSurveyFlag]: fieldMapping.submitted,
      };

      const status = getSurveyStatus(participant, fieldMapping.mouthwashSurveyFlag);

      expect(status.date).toBe('N/A');
      expect(status.itemStatus).toBe('Submitted');
    });

    it('returns N/A metadata when survey flag is unmapped', () => {
      const status = getSurveyStatus({}, 999999);
      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'N/A',
        date: 'N/A',
      });
    });

    it('returns not started metadata when survey never began', () => {
      const participant = {
        [fieldMapping.mreStatusFlag]: fieldMapping.notStarted,
      };

      const status = getSurveyStatus(participant, fieldMapping.mreStatusFlag);

      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'Not Started',
        date: 'N/A',
      });
    });

    it('returns not yet eligible metadata when survey not available', () => {
      const participant = {
        [fieldMapping.promisSurveyFlag]: fieldMapping.notYetEligible,
      };

      const status = getSurveyStatus(participant, fieldMapping.promisSurveyFlag);

      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'Not Yet Eligible',
        date: 'N/A',
      });
    });

    it('falls back to Not Eligible for Experience/CSH/Preference surveys', () => {
      const flags = [
        fieldMapping.experienceSurvey,
        fieldMapping.cancerScreeningHistorySurveyStatus,
        fieldMapping.preferenceSurveyStatus,
      ];

      flags.forEach((flag) => {
        const status = getSurveyStatus({}, flag);
        expect(status).toEqual({
          icon: 'fa-solid fa-xmark fa-2x',
          color: 'icon--error',
          itemStatus: 'Not Eligible',
          date: 'N/A',
        });
      });
    });

    it('falls back to Not Yet Eligible for DHQ', () => {
      const status = getSurveyStatus({}, fieldMapping.dhqSurveyStatus);
      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'Not Yet Eligible',
        date: 'N/A',
      });
    });

    it('falls back to Not Yet Eligible for Diet Screener', () => {
      const status = getSurveyStatus({}, fieldMapping.dietScreenerSurveyStatus);
      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'Not Yet Eligible',
        date: 'N/A',
      });
    });

    it('returns N/A metadata for unknown survey states', () => {
      const participant = {
        [fieldMapping.sasStatusFlag]: 12345,
      };

      const status = getSurveyStatus(participant, fieldMapping.sasStatusFlag);
      expect(status).toEqual({
        icon: 'fa-solid fa-xmark fa-2x',
        color: 'icon--error',
        itemStatus: 'N/A',
        date: 'N/A',
      });
    });
  });

  describe('consentHandler', () => {
    it('renders signed consent row with download link and formatted date', () => {
      const participant = {
        [fieldMapping.consentFlag]: fieldMapping.yes,
        [fieldMapping.consentDate]: '2024-03-20T00:00:00Z',
        [fieldMapping.consentVersion]: 'v2',
      };

      const row = consentHandler(participant);

      expect(row).toContain('fa-solid fa-check fa-2x icon--success');
      expect(row).toContain('Signed');
      expect(row).toContain(formatDate('2024-03-20T00:00:00Z'));
      expect(row).toContain('v2');
      expect(row).toContain('id="downloadCopy"');
      expect(row).not.toContain('link--disabled');
    });

    it('renders not signed consent row with disabled link', () => {
      const participant = {
        [fieldMapping.consentFlag]: fieldMapping.no,
      };

      const row = consentHandler(participant);

      expect(row).toContain('fa-solid fa-xmark fa-2x icon--error');
      expect(row).toContain('Not Signed');
      expect(row).toContain('N/A');
      expect(row).toContain('link--disabled');
      expect(row).not.toContain('id="downloadCopy"');
    });
  });

  describe('agreement handlers and profile state', () => {
    it('renders HIPAA row with active download when signed', () => {
      const participant = buildParticipant({
        [fieldMapping.hipaaFlag]: fieldMapping.yes,
        [fieldMapping.hipaaDate]: '2024-04-02T00:00:00Z',
        [fieldMapping.hipaaVersion]: 'HP_HIPAA_V1.0',
      });

      const row = hipaaHandler(participant);
      expect(row).toContain('HIPAA');
      expect(row).toContain('fa-solid fa-check');
      expect(row).toContain('icon--success');
      expect(row).toContain(formatDate('2024-04-02T00:00:00Z'));
      expect(row).toContain('downloadCopyHIPAA');
    });

    it('renders disabled HIPAA row when not signed', () => {
      const row = hipaaHandler(buildParticipant());
      expect(row).toContain('Not Signed');
      expect(row).toContain('link--disabled');
    });

    it('renders user profile submission state', () => {
      const submittedRow = userProfile(buildParticipant({
        [fieldMapping.userProfileFlag]: fieldMapping.yes,
        [fieldMapping.userProfileDateTime]: '2024-05-01T00:00:00Z',
      }));
      expect(submittedRow).toContain('Submitted');
      expect(submittedRow).toContain(formatDate('2024-05-01T00:00:00Z'));
      expect(submittedRow).toContain('N</td>');

      const pendingRow = userProfile(buildParticipant());
      expect(pendingRow).toContain('Not Submitted');
      expect(pendingRow).toContain('N/A');
    });
  });

  describe('verificationStatus', () => {
    const createParticipant = (flag) => buildParticipant({
      [fieldMapping.verifiedFlag]: flag,
      [fieldMapping.verficationDate]: '2024-05-10T00:00:00Z',
    });

    it('marks verified participants with checkmark and date', () => {
      const row = verificationStatus(createParticipant(fieldMapping.verified));
      expect(row).toContain('fa-solid fa-check');
      expect(row).toContain('icon--success');
      expect(row).toContain('Verified');
      expect(row).toContain(formatDate('2024-05-10T00:00:00Z'));
    });

    it('shows pending icons for not yet verified participants', () => {
      const row = verificationStatus(createParticipant(fieldMapping.notYetVerified));
      expect(row).toContain('fa-solid fa-hashtag');
      expect(row).toContain('Not yet Verified');
      expect(row).toContain('N/A');
    });

    it('handles outreach timed out with warning styling', () => {
      const row = verificationStatus(createParticipant(fieldMapping.outreachTimedout));
      expect(row).toContain('fa-solid fa-hashtag');
      expect(row).toContain('Outreach Timed Out');
    });

    it('flags unknown statuses as errors', () => {
      const row = verificationStatus(createParticipant(999999));
      expect(row).toContain('Error: unhandled status in verificationStatus');
    });
  });

  describe('survey rows and refusals', () => {
    it('includes refusal flag on baseline BOH survey rows', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedSurvey]: fieldMapping.yes,
        },
        [fieldMapping.bohStatusFlag]: fieldMapping.submitted,
        [fieldMapping.bohCompletedDate1]: '2024-03-03T00:00:00Z',
      });

      const row = baselineBOHSurvey(participant);
      expect(row).toContain('Y');
      expect(row).toContain('Submitted');
      expect(row).toContain(formatDate('2024-03-03T00:00:00Z'));
    });
  });

  describe('biospecimen samples', () => {
    it('renders collected blood sample status with research date', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedBlood]: fieldMapping.no,
        },
        [fieldMapping.baselineBloodCollectedFlag]: fieldMapping.yes,
        [fieldMapping.biospecimenCollectionDetail]: {
          [fieldMapping.biospecimenBaselineCollection]: {
            [fieldMapping.biospecimenBloodCollection]: fieldMapping.biospecimenResearch,
            [fieldMapping.researchBloodCollectedDateTime]: '2024-01-10T00:00:00Z',
          },
        },
      });

      const row = baselineBloodSample(participant);
      expect(row).toContain('Collected');
      expect(row).toContain('Research');
      expect(row).toContain('01/10/2024');
    });

    it('renders clinical urine collection details', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedUrine]: fieldMapping.yes,
        },
        [fieldMapping.urineFlag]: fieldMapping.yes,
        [fieldMapping.biospecimenCollectionDetail]: {
          [fieldMapping.biospecimenBaselineCollection]: {
            [fieldMapping.biospecimenUrineCollection]: fieldMapping.biospecimenClinical,
            [fieldMapping.clinicalUrineDateTime]: '2024-02-02T00:00:00Z',
          },
        },
      });

      const row = baselineUrineSample(participant);
      expect(row).toContain('Collected');
      expect(row).toContain('Clinical');
      expect(row).toContain('Y');
      expect(row).toContain('02/02/2024');
    });

    it('displays research mouthwash collection errors for malformed dates', () => {
      expectConsole('error', /Error formatting mouthwash collection date:.*Invalid timestamp format/);
      const participant = buildParticipant({
        [fieldMapping.baselineMouthwashCollectedFlag]: fieldMapping.yes,
        [fieldMapping.biospecimenCollectionDetail]: {
          [fieldMapping.biospecimenBaselineCollection]: {
            [fieldMapping.biospecimenMouthwashCollection]: fieldMapping.biospecimenResearch,
            [fieldMapping.mouthwashDateTime]: 'not-a-date',
          },
        },
      });

      const row = baselineResearchMouthwashSample(participant);
      expect(row).toContain('Invalid timestamp format: not-a-date');
    });

    it('renders home mouthwash initial kit with shipped status and shipped date', () => {
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwash]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
              [fieldMapping.kitShippedTime]: '2024-04-01T00:00:00Z',
            },
          },
        },
      });

      const row = baselineHomeMouthwashSample(participant);
      expect(row).toContain('Home Mouthwash Initial');
      expect(row).toContain('Not Collected');
      expect(row).toContain('Kit Shipped');
      expect(row).toContain('04/01/2024');
    });

    it('renders home mouthwash replacement kit 1 with shipped status and shipped date', () => {
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL1]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
              [fieldMapping.kitShippedTime]: '2024-05-01T00:00:00Z',
            },
          },
        },
      });

      const row = baselineMouthwashR1Sample(participant);
      expect(row).toContain('Home Mouthwash R1');
      expect(row).toContain('Not Collected');
      expect(row).toContain('Kit Shipped');
      expect(row).toContain('05/01/2024');
    });

    it('renders home mouthwash replacement kit 2 with shipped status and shipped date', () => { 
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
              [fieldMapping.kitShippedTime]: '2024-05-01T00:00:00Z',
            },
          },
        },
      });

      const row = baselineMouthwashR2Sample(participant);
      expect(row).toContain('Home Mouthwash R2');
      expect(row).toContain('Not Collected');
      expect(row).toContain('Kit Shipped');
      expect(row).toContain('05/01/2024');

    });

    it('renders home mouthwash initial kits with refusal state and kit status', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedMouthwash]: fieldMapping.yes,
        },
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwash]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.received,
              [fieldMapping.kitReceivedTime]: '2024-04-04T00:00:00Z',
            },
          },
        },
      });

      const row = baselineHomeMouthwashSample(participant);
      expect(row).toContain('Home Mouthwash Initial');
      expect(row).toContain('Collected');
      expect(row).toContain('Kit Received');
      expect(row).toContain('Y');
    });

    it('renders replacement kits without refusal data and exposes kit status text', () => {
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL1]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.pending,
            },
          },
        },
      });

      const row = baselineMouthwashR1Sample(participant);
      expect(row).toContain('Home Mouthwash R1');
      expect(row).toContain('Not Collected');
      expect(row).toContain('Kit Pending');
      expect(row).toContain('N/A');
    });
  });

  describe('payments and reports', () => {
    it('renders payment eligibility and choice', () => {
      const participant = {
        [fieldMapping.paymentRound]: {
          [fieldMapping.baselinePayment]: {
            [fieldMapping.eligiblePayment]: fieldMapping.yes,
            [fieldMapping.eligiblePaymentRoundTimestamp]: '2024-05-01T00:00:00Z',
            [fieldMapping.paymentChosen]: 'Gift Card',
          },
        },
      };

      const row = baselinePayment(participant);
      expect(row).toContain('Eligible');
      expect(row).toContain('Gift Card');
      expect(row).toContain('05/01/2024');
    });

    it('renders issued payment metadata when incentives are processed', () => {
      const participant = {
        [fieldMapping.paymentRound]: {
          [fieldMapping.biospecimenBaselineCollection]: {
            [fieldMapping.paymentIssued]: fieldMapping.yes,
            [fieldMapping.datePaymentIssued]: '2024-05-02T00:00:00Z',
          },
        },
      };

      const row = baselinePayment(participant);
      expect(row).toContain('Issued on 05/02/2024');
    });

    it('renders declined payment when participant refused baseline payment', () => {
      const participant = {
        [fieldMapping.paymentRound]: {
          [fieldMapping.baselinePayment]: {
            [fieldMapping.eligiblePayment]: fieldMapping.no,
            [fieldMapping.paymentChosen]: 'Direct Deposit',
          },
          [fieldMapping.biospecimenBaselineCollection]: {
            [fieldMapping.refusedBaselinePayment]: fieldMapping.yes,
            [fieldMapping.refusedBaselinePaymentDate]: '2024-05-03T00:00:00Z',
          },
        },
      };

      const row = baselinePayment(participant);
      expect(row).toContain('Not Eligible');
      expect(row).toContain('Declined on 05/03/2024');
    });

    it('renders physical activity report availability with viewed status', () => {
      const timestampKey = `d_${fieldMapping.reports.physicalActivity.reportTS}`;
      const participant = buildParticipant({
        [fieldMapping.reports.physicalActivityReport]: {
          [fieldMapping.reports.physicalActivity.status]: fieldMapping.reports.viewed,
        },
      });
      const reports = {
        physActReport: {
          [timestampKey]: '2024-06-06T00:00:00Z',
        },
      };

      const row = baselinePhysActReport(participant, reports);
      expect(row).toContain('Available');
      expect(row).toContain('Viewed');
      expect(row).toContain('downloadPhysActReport');
    });

    it('renders DHQ3 HEI report rows with combined internal/external statuses', () => {
      const participant = buildParticipant({
        [fieldMapping.dhqSurveyStatus]: fieldMapping.submitted,
        [fieldMapping.dhqSurveyCompletedDate]: '2024-07-07T00:00:00Z',
        [fieldMapping.reports.dhq3.reportStatusInternal]: fieldMapping.reports.viewed,
        [fieldMapping.reports.dhq3.reportStatusExternal]: fieldMapping.reports.declined,
      });

      const row = dhq3Report(participant, {});
      expect(row).toContain('Available');
      expect(row).toContain('Int: Viewed, Ext: Declined');
      expect(row).toContain('downloadDHQHEIReport');
    });

    it('disables DHQ3 HEI report when survey not submitted', () => {
      const row = dhq3Report(buildParticipant(), {});
      expect(row).toContain('Unavailable');
      expect(row).toContain('link--disabled');
    });
  });

  describe('biospecimenStatus', () => {
    it('returns Research when collection type is research', () => {
      const collection = {
        [fieldMapping.biospecimenBloodCollection]: fieldMapping.biospecimenResearch,
      };

      const status = biospecimenStatus(collection, fieldMapping.biospecimenBloodCollection, fieldMapping.biospecimenBaselineCollection);

      expect(status).toBe('Research');
    });

    it('returns Clinical when collection type is clinical', () => {
      const collection = {
        [fieldMapping.biospecimenUrineCollection]: fieldMapping.biospecimenClinical,
      };

      const status = biospecimenStatus(collection, fieldMapping.biospecimenUrineCollection, fieldMapping.biospecimenBaselineCollection);

      expect(status).toBe('Clinical');
    });

    it('returns Home when collection type is home', () => {
      const collection = {
        [fieldMapping.biospecimenMouthwashCollection]: fieldMapping.biospecimenHome,
      };

      const status = biospecimenStatus(collection, fieldMapping.biospecimenMouthwashCollection, fieldMapping.biospecimenBaselineCollection);

      expect(status).toBe('Home');
    });

    it('returns N/A when collection is null', () => {
      const status = biospecimenStatus(null, fieldMapping.biospecimenBloodCollection, fieldMapping.biospecimenBaselineCollection);

      expect(status).toBe('N/A');
    });

    it('returns N/A when collection type is unrecognized', () => {
      const collection = {
        [fieldMapping.biospecimenBloodCollection]: 999999,
      };

      const status = biospecimenStatus(collection, fieldMapping.biospecimenBloodCollection, fieldMapping.biospecimenBaselineCollection);

      expect(status).toBe('N/A');
    });
  });

  describe('additional verification statuses', () => {
    const createParticipant = (flag) => buildParticipant({
      [fieldMapping.verifiedFlag]: flag,
      [fieldMapping.verficationDate]: '2024-05-10T00:00:00Z',
    });

    it('handles cannotBeVerified status', () => {
      const row = verificationStatus(createParticipant(fieldMapping.cannotBeVerified));
      expect(row).toContain('fa-solid fa-xmark');
      expect(row).toContain('icon--error');
      expect(row).toContain('Cannot Be Verified');
    });

    it('handles noLongerEnrolling status', () => {
      const row = verificationStatus(createParticipant(fieldMapping.noLongerEnrolling));
      expect(row).toContain('fa-solid fa-xmark');
      expect(row).toContain('icon--error');
      expect(row).toContain('No Longer Enrolling');
    });

    it('handles duplicate status', () => {
      const row = verificationStatus(createParticipant(fieldMapping.duplicate));
      expect(row).toContain('fa-solid fa-xmark');
      expect(row).toContain('icon--error');
      expect(row).toContain('Duplicate');
    });
  });

  describe('dhqSurvey', () => {
    it('renders DHQ survey with username and study ID in setting column', () => {
      const participant = buildParticipant({
        [fieldMapping.dhqSurveyStatus]: fieldMapping.submitted,
        [fieldMapping.dhqSurveyCompletedDate]: '2024-08-15T00:00:00Z',
        [fieldMapping.dhqUsername]: 'participant123',
        [fieldMapping.dhqStudyID]: 'study_456',
      });

      const row = dhqSurvey(participant);
      expect(row).toContain('DHQ III');
      expect(row).toContain('Follow-Up 6-mo');
      expect(row).toContain('Submitted');
      expect(row).toContain('Username: participant123');
      expect(row).toContain('Study ID:  456');
    });

    it('renders N/A setting when username or study ID is missing', () => {
      const participant = buildParticipant({
        [fieldMapping.dhqSurveyStatus]: fieldMapping.started,
        [fieldMapping.dhqSurveyStartDate]: '2024-08-10T00:00:00Z',
      });

      const row = dhqSurvey(participant);
      expect(row).toContain('Started');
      const settingMatch = row.match(/<td>N\/A<\/td>/g);
      expect(settingMatch).not.toBeNull();
    });

    it('includes refusal when all future activities are refused', () => {
      const participant = buildParticipant({
        [fieldMapping.refusedAllFutureActivities]: fieldMapping.yes,
        [fieldMapping.dhqSurveyStatus]: fieldMapping.notStarted,
      });

      const row = dhqSurvey(participant);
      expect(row).toContain('Not Started');
      expect(row).toContain('>Y<');
    });

    it('includes refusal when all future surveys are refused', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedFutureSurveys]: fieldMapping.yes,
        },
        [fieldMapping.dhqSurveyStatus]: fieldMapping.notStarted,
      });

      const row = dhqSurvey(participant);
      expect(row).toContain('>Y<');
    });
  });

  describe('baselinePromisSurvey', () => {
    it('renders PROMIS survey with correct timeline', () => {
      const participant = buildParticipant({
        [fieldMapping.promisSurveyFlag]: fieldMapping.submitted,
        [fieldMapping.promisSurveyCompletedDate]: '2024-09-01T00:00:00Z',
      });

      const row = baselinePromisSurvey(participant);
      expect(row).toContain('Follow-Up 3-mo');
      expect(row).toContain('Quality of Life');
      expect(row).toContain('Submitted');
    });

    it('marks refusal when quality of life survey is refused', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedQualityOfLifeSurvey]: fieldMapping.yes,
        },
        [fieldMapping.promisSurveyFlag]: fieldMapping.notStarted,
      });

      const row = baselinePromisSurvey(participant);
      expect(row).toContain('>Y<');
    });

    it('marks refusal when all future surveys are refused', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedFutureSurveys]: fieldMapping.yes,
        },
        [fieldMapping.promisSurveyFlag]: fieldMapping.notStarted,
      });

      const row = baselinePromisSurvey(participant);
      expect(row).toContain('>Y<');
    });

    it('marks refusal when all future activities are refused', () => {
      const participant = buildParticipant({
        [fieldMapping.refusedAllFutureActivities]: fieldMapping.yes,
        [fieldMapping.promisSurveyFlag]: fieldMapping.notStarted,
      });

      const row = baselinePromisSurvey(participant);
      expect(row).toContain('>Y<');
    });

    it('shows no refusal when none of the refusal flags are set', () => {
      const participant = buildParticipant({
        [fieldMapping.promisSurveyFlag]: fieldMapping.notStarted,
      });

      const row = baselinePromisSurvey(participant);
      expect(row).toContain('>N<');
    });
  });

  describe('baselineMouthwashR2Sample', () => {
    it('renders R2 replacement kit as collected when received', () => {
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.received,
              [fieldMapping.kitReceivedTime]: '2024-10-10T00:00:00Z',
            },
          },
        },
      });

      const row = baselineMouthwashR2Sample(participant);
      expect(row).toContain('Home Mouthwash R2');
      expect(row).toContain('Collected');
      expect(row).toContain('Kit Received');
      expect(row).toContain('10/10/2024');
      expect(row).toContain('Home');
    });

    it('renders R2 kit as not collected when shipped but not received', () => {
      const participant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
            },
          },
        },
      });

      const row = baselineMouthwashR2Sample(participant);
      expect(row).toContain('Home Mouthwash R2');
      expect(row).toContain('Not Collected');
      expect(row).toContain('Kit Shipped');
    });

    it('always shows N/A for refusal on R2 replacement kits', () => {
      const participant = buildParticipant({
        [fieldMapping.refusalOptions]: {
          [fieldMapping.refusedMouthwash]: fieldMapping.yes,
        },
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitType]: fieldMapping.kitTypeValues.homeMouthwash,
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.received,
              [fieldMapping.kitReceivedTime]: '2024-10-10T00:00:00Z',
            },
          },
        },
      });

      const row = baselineMouthwashR2Sample(participant);
      const refusalMatch = row.match(/>N\/A</g);
      expect(refusalMatch).not.toBeNull();
      expect(refusalMatch.length).toBeGreaterThan(0);
    });
  });

  describe('getKitShippedStatusDates', () => {
    it('returns an object containing only shipped kits and their shipped dates', () => {
      const mockParticipant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwash]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.received,
              [fieldMapping.kitShippedTime]: '2024-11-01T00:00:00.000Z',
            },
            [fieldMapping.bioKitMouthwashBL1]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
              [fieldMapping.kitShippedTime]: '2024-11-05T00:00:00.000Z',
            },
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.assigned,
            },
          },
        },
      });

      expect(getKitShippedStatusDates(mockParticipant)).toEqual({
        [fieldMapping.bioKitMouthwashBL1]: '2024-11-05T00:00:00.000Z',
      });
    });

    it('returns a single kit round with shipped date when only one kit is shipped', () => {
      const mockParticipant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwash]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.shipped,
              [fieldMapping.kitShippedTime]: '2024-11-01T00:00:00.000Z',
            },
            [fieldMapping.bioKitMouthwashBL1]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.pending,
            },
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.pending,
            },
          },
        },
      });

      expect(getKitShippedStatusDates(mockParticipant)).toEqual({
        [fieldMapping.bioKitMouthwash]: '2024-11-01T00:00:00.000Z',
      });
    });

    it('returns an empty object when no kit statuses are shipped', () => {
      const mockParticipant = buildParticipant({
        [fieldMapping.collectionDetails]: {
          [fieldMapping.baseline]: {
            [fieldMapping.bioKitMouthwash]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.received,
              [fieldMapping.kitShippedTime]: '2024-11-01T00:00:00.000Z',
            },
            [fieldMapping.bioKitMouthwashBL1]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.pending,
            },
            [fieldMapping.bioKitMouthwashBL2]: {
              [fieldMapping.kitStatus]: fieldMapping.kitStatusValues.pending,
            },
          },
        },
      });
      expect(getKitShippedStatusDates(mockParticipant)).toEqual({});
  });

  it('handles missing baseline collection details', () => {
    const mockParticipant = buildParticipant({
      [fieldMapping.collectionDetails]: {
        [fieldMapping.baseline]: {
          // Edge Case: No kit details provided
        },
      },
    });
    expect(getKitShippedStatusDates(mockParticipant)).toEqual({});
  });
});

  describe('edge cases and null/undefined handling', () => {
    it('handles null participant in verificationStatus', () => {
      const row = verificationStatus(null);
      expect(row).toContain('N/A');
      expect(row).toContain('fa-solid fa-xmark');
    });

    it('handles undefined participant in verificationStatus', () => {
      const row = verificationStatus(undefined);
      expect(row).toContain('N/A');
      expect(row).toContain('fa-solid fa-xmark');
    });

    it('handles missing refusalOptions gracefully in baselineBOHSurvey', () => {
      const participant = {
        [fieldMapping.bohStatusFlag]: fieldMapping.submitted,
        [fieldMapping.bohCompletedDate1]: '2024-03-03T00:00:00Z',
      };

      const row = baselineBOHSurvey(participant);
      expect(row).toContain('N</td>');
      expect(row).toContain('Submitted');
    });

    it('handles missing biospecimenCollectionDetail in baselineBloodSample', () => {
      const participant = buildParticipant({
        [fieldMapping.baselineBloodCollectedFlag]: fieldMapping.no,
      });

      const row = baselineBloodSample(participant);
      expect(row).toContain('Not Collected');
      expect(row).toContain('N/A');
    });

    it('handles missing collectionDetails in baselineHomeMouthwashSample', () => {
      const participant = buildParticipant();

      const row = baselineHomeMouthwashSample(participant);
      expect(row).toContain('Not Collected');
      expect(row).toContain('N/A');
    });

    it('handles missing paymentRound in baselinePayment', () => {
      const participant = {};

      const row = baselinePayment(participant);
      expect(row).toContain('N/A');
    });

    it('handles null participant in baselinePayment', () => {
      const row = baselinePayment(null);
      expect(row).toContain('N/A');
    });

    it('handles missing reports object in baselinePhysActReport', () => {
      const participant = buildParticipant();

      const row = baselinePhysActReport(participant, null);
      expect(row).toContain('Unavailable');
      expect(row).toContain('link--disabled');
    });

    it('handles empty reports object in baselinePhysActReport', () => {
      const participant = buildParticipant();

      const row = baselinePhysActReport(participant, {});
      expect(row).toContain('Unavailable');
    });

    it('handles missing physActReport in reports', () => {
      const participant = buildParticipant();
      const reports = { otherReport: {} };

      const row = baselinePhysActReport(participant, reports);
      expect(row).toContain('Unavailable');
    });

    it('handles missing report status in baselinePhysActReport', () => {
      const timestampKey = `d_${fieldMapping.reports.physicalActivity.reportTS}`;
      const participant = buildParticipant();
      const reports = {
        physActReport: {
          [timestampKey]: '2024-06-06T00:00:00Z',
        },
      };

      const row = baselinePhysActReport(participant, reports);
      expect(row).toContain('Available');
      expect(row).toContain('N/A');
    });

    it('handles missing dhqSurveyCompletedDate in dhq3Report', () => {
      const participant = buildParticipant({
        [fieldMapping.dhqSurveyStatus]: fieldMapping.submitted,
      });

      const row = dhq3Report(participant, {});
      expect(row).toContain('Available');
      expect(row).toContain('N/A');
    });

    it('handles missing internal/external report statuses in dhq3Report', () => {
      const participant = buildParticipant({
        [fieldMapping.dhqSurveyStatus]: fieldMapping.submitted,
        [fieldMapping.dhqSurveyCompletedDate]: '2024-07-07T00:00:00Z',
      });

      const row = dhq3Report(participant, {});
      expect(row).toContain('Int: Unread');
      expect(row).toContain('Ext: Unread');
    });

    it('handles consent with missing date', () => {
      const participant = {
        [fieldMapping.consentFlag]: fieldMapping.yes,
        [fieldMapping.consentVersion]: 'v2',
      };

      const row = consentHandler(participant);
      expect(row).toContain('Signed');
      expect(row).toContain('undefined');
    });

    it('handles HIPAA with missing date', () => {
      const participant = buildParticipant({
        [fieldMapping.hipaaFlag]: fieldMapping.yes,
        [fieldMapping.hipaaVersion]: 'HP_HIPAA_V1.0',
      });

      const row = hipaaHandler(participant);
      expect(row).toContain('Signed');
    });
  });
});

describe('four-month survey summary', () => {
  const f = fieldMapping.followups;
  const cells = html => [...html.matchAll(/<td>([^<]*)<\/td>/g)].map(match => match[1]);

  it.each([
    [null, 'Not Eligible', 'N/A'],
    [fieldMapping.notStarted, 'Not Eligible', 'N/A'],
    [fieldMapping.started, 'Started', '06/01/2025'],
    [fieldMapping.submitted, 'Submitted', '07/01/2025'],
  ])('renders Standalone COVID (Sunset) baseline row for status %s', (status, label, date) => {
    const participant = {
      [fieldMapping.covidFlag]: status,
      [fieldMapping.covidStartDate]: '2025-06-01T17:00:00Z',
      [fieldMapping.covidCompletedDate]: '2025-07-01T17:00:00Z',
      [fieldMapping.refusalOptions]: { [fieldMapping.refusedFutureSurveys]: fieldMapping.yes },
    };
    expect(cells(baselineCOVIDSurvey(participant))).toEqual(
      expect.arrayContaining(['Baseline', 'Survey', 'Standalone COVID (Sunset)', label, date, 'N/A', 'Y', 'N/A']),
    );
  });

  it('shows open 4-month rows, hides future-dated unstarted backlog rows, and retains recorded progress after withdrawal', () => {
    const oral = { [f.activityRound]: 'A9', [f.activityType]: f.oralGutHealthSurvey, [f.eligibilityStartAt]: '2024-01-01T00:00:00Z' };
    const covid = { [f.activityRound]: 'A10', [f.activityType]: f.abridgedCovidSurvey, [f.eligibilityStartAt]: '2099-01-01T00:00:00Z' };
    const p = { followups: [oral, covid], [fieldMapping.refusedAllFutureActivities]: fieldMapping.yes };

    let html = followupSummaryRows(p);
    expect(cells(html)).toEqual(expect.arrayContaining(['A9', 'Oral & Gut Health', 'Survey', '4-mo', 'Not Started', 'Y']));
    expect(html).not.toContain('A10');
    expect(html).not.toContain('Payment');

    // Recorded Started/Submitted staff history stays visible even after withdrawal.
    p[fieldMapping.withdrawConsent] = fieldMapping.yes;
    oral.surveyTracking = [{ [f.surveyType]: f.oralGutHealthSurvey, [f.surveyStatus]: fieldMapping.started, [f.surveyStartedAt]: '2025-02-03T18:00:00Z' }];
    covid.surveyTracking = [{ [f.surveyType]: f.abridgedCovidSurvey, [f.surveyStatus]: fieldMapping.submitted, [f.surveySubmittedAt]: '2025-03-04T18:00:00Z' }];
    html = followupSummaryRows(p);
    expect(cells(html)).toEqual(expect.arrayContaining(['A9', 'Oral & Gut Health', 'Started', '02/03/2025']));
    expect(cells(html)).toEqual(expect.arrayContaining(['A10', 'Abridged COVID', 'Submitted', '03/04/2025']));
    expect(html.indexOf('A9')).toBeLessThan(html.indexOf('A10'));
  });

  it('interleaves mixed standalone surveys and collections across A1, A2, A3, and A10 without row or progress bleed', () => {
    const html = followupSummaryRows({
      followups: [
        {
          [f.activityRound]: 'A1',
          [f.activityType]: f.oralGutHealthSurvey,
          [f.eligibilityStartAt]: '2026-01-01T00:00:00Z',
          surveyTracking: [{ [f.surveyType]: f.oralGutHealthSurvey, [f.surveyStatus]: fieldMapping.started, [f.surveyStartedAt]: '2026-01-05T17:00:00Z' }],
        },
        {
          [f.activityRound]: 'A2',
          [f.activityType]: f.ABC,
          [f.eligibilityEndAt]: '2027-01-01T00:00:00Z',
          collectionsTracking: [{ [f.collectionType]: f.blood, [f.sampleCollectedAt]: '2026-02-10T17:00:00Z' }],
        },
        {
          [f.activityRound]: 'A3',
          [f.activityType]: f.SSC,
          [f.eligibilityEndAt]: '2028-01-01T00:00:00Z',
          surveyTracking: [{ [f.surveyType]: f.bloodUrineMouthwashSurvey, [f.surveyStatus]: fieldMapping.submitted, [f.surveySubmittedAt]: '2026-03-11T17:00:00Z' }],
          paymentTracking: [{ [fieldMapping.eligiblePaymentRoundTimestamp]: '2026-03-12T17:00:00Z' }],
        },
        {
          [f.activityRound]: 'A10',
          [f.activityType]: f.abridgedCovidSurvey,
          [f.eligibilityStartAt]: '2026-01-01T00:00:00Z',
          surveyTracking: [{ [f.surveyType]: f.abridgedCovidSurvey, [f.surveyStatus]: fieldMapping.submitted, [f.surveySubmittedAt]: '2026-04-12T17:00:00Z' }],
        },
      ],
    });

    const table = document.createElement('table');
    table.innerHTML = `<tbody>${html}</tbody>`;
    const rows = [...table.querySelectorAll('tr')].map(tr => [...tr.cells].map(td => td.textContent));
    expect(rows.filter(r => r[1] === 'A1')).toHaveLength(1);
    expect(rows.filter(r => r[1] === 'A10')).toHaveLength(1);
    expect(rows.filter(r => r[1] === 'A2').some(r => r[4] === '4-mo')).toBe(false);
    expect(rows.filter(r => r[1] === 'A3').some(r => r[4] === 'Research B/U/M' && r[5] === 'Submitted')).toBe(true);
    expect(rows.find(r => r[1] === 'A1')).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', 'Survey', '4-mo', 'Started', '01/05/2026']));
    expect(rows.find(r => r[1] === 'A10')).toEqual(expect.arrayContaining(['A10', 'Abridged COVID', 'Survey', '4-mo', 'Submitted', '04/12/2026']));
    const roundsOrder = [...new Set(rows.map(r => r[1]))];
    expect(roundsOrder).toEqual(['A1', 'A2', 'A3', 'A10']);
  });

  it('uses the earliest finalized collection when research and clinical blood collections coexist on A3', () => {
    const bloodTube = fieldMapping.tubeConcepts.blood[0];
    const buildCollection = (setting, finalizedAt, extra = {}) => ({
      [fieldMapping.biospecimenFlag]: setting,
      [fieldMapping.collectionIsFinalized]: fieldMapping.yes,
      [fieldMapping.collectionFinalizedTimestamp]: finalizedAt,
      [bloodTube]: { [f.biospecimenTubeCollected]: fieldMapping.yes },
      ...extra,
    });
    const bloodRow = (biospecimen) => {
      const html = followupSummaryRows({
        followups: [{
          [f.activityRound]: 'A3',
          [f.activityType]: f.SSC,
          [f.eligibilityEndAt]: '2028-01-01T00:00:00Z',
          biospecimen,
          collectionsTracking: [{ [f.collectionType]: f.blood, [f.sampleCollectedAt]: '2026-04-10T17:00:00Z' }],
        }],
      });
      const table = document.createElement('table');
      table.innerHTML = `<tbody>${html}</tbody>`;
      return [...table.querySelectorAll('tr')]
        .map(tr => [...tr.cells].map(td => td.textContent))
        .find(r => r[4] === 'Blood');
    };

    const researchEarlier = bloodRow([
      buildCollection(fieldMapping.biospecimenClinical, '2026-04-10T17:00:00Z'),
      buildCollection(fieldMapping.biospecimenResearch, '2026-03-05T17:00:00Z', {
        [f.biospecimenCollectionTime]: '2026-03-05T17:00:00Z',
      }),
    ]);
    expect(researchEarlier).toEqual(expect.arrayContaining(['A3', 'Blood', 'Collected', '03/05/2026', 'Research']));

    const clinicalEarlier = bloodRow([
      buildCollection(fieldMapping.biospecimenResearch, '2026-05-15T17:00:00Z', {
        [f.biospecimenCollectionTime]: '2026-05-15T17:00:00Z',
      }),
      buildCollection(fieldMapping.biospecimenClinical, '2026-04-10T17:00:00Z'),
    ]);
    expect(clinicalEarlier).toEqual(expect.arrayContaining(['A3', 'Blood', 'Collected', '04/10/2026', 'Clinical']));
  });

  it('shows Y refusal on A1/A2 for deceased plus refusedFutureSurveys and renders no 4-month rows when withdrawn has none', () => {
    const html = followupSummaryRows({
      [fieldMapping.participantDeceased]: fieldMapping.yes,
      [fieldMapping.refusalOptions]: { [fieldMapping.refusedFutureSurveys]: fieldMapping.yes },
      followups: [
        { [f.activityRound]: 'A1', [f.activityType]: f.oralGutHealthSurvey, [f.eligibilityStartAt]: '2024-01-01T00:00:00Z' },
        { [f.activityRound]: 'A2', [f.activityType]: f.abridgedCovidSurvey, [f.eligibilityStartAt]: '2024-01-01T00:00:00Z' },
      ],
    });
    expect(cells(html)).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', '4-mo', 'Not Started', 'Y']));
    expect(cells(html)).toEqual(expect.arrayContaining(['A2', 'Abridged COVID', '4-mo', 'Not Started', 'Y']));

    const withdrawnHtml = followupSummaryRows({
      [fieldMapping.withdrawConsent]: fieldMapping.yes,
      followups: [],
    });
    expect(withdrawnHtml).toBe('');
  });

  it('hides unopened 4-month rows when withdrawal or destruction occurred before eligibilityStartAt while preserving post-opening history', () => {
    const eligibilityStartAt = '2026-03-01T00:00:00-05:00';
    const activity = { [f.activityRound]: 'A1', [f.activityType]: f.oralGutHealthSurvey, [f.eligibilityStartAt]: eligibilityStartAt };

    expect(followupSummaryRows({
      [fieldMapping.withdrawConsent]: fieldMapping.yes,
      [fieldMapping.dateWithdrewConsentRequested]: '2026-02-01T17:00:00Z',
      followups: [activity],
    })).toBe('');

    expect(followupSummaryRows({
      [fieldMapping.destroyData]: fieldMapping.yes,
      [fieldMapping.dateDataDestroyRequested]: '2026-02-15T17:00:00Z',
      followups: [activity],
    })).toBe('');

    expect(followupSummaryRows({
      [fieldMapping.withdrawConsent]: fieldMapping.yes,
      followups: [activity],
    })).toBe('');

    const withdrewAfterOpening = followupSummaryRows({
      [fieldMapping.withdrawConsent]: fieldMapping.yes,
      [fieldMapping.dateWithdrewConsentRequested]: '2026-04-01T17:00:00Z',
      followups: [activity],
    });
    expect(cells(withdrewAfterOpening)).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', '4-mo', 'Not Started']));

    const startedBeforeWithdrawal = followupSummaryRows({
      [fieldMapping.withdrawConsent]: fieldMapping.yes,
      [fieldMapping.dateWithdrewConsentRequested]: '2026-02-01T17:00:00Z',
      followups: [{
        ...activity,
        surveyTracking: [{ [f.surveyType]: f.oralGutHealthSurvey, [f.surveyStatus]: fieldMapping.started, [f.surveyStartedAt]: '2026-01-20T17:00:00Z' }],
      }],
    });
    expect(cells(startedBeforeWithdrawal)).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', 'Started', '01/20/2026']));
  });

  it('hides unstarted 4-month rows with missing or invalid eligibilityStartAt while preserving started or submitted rows', () => {
    [undefined, null, 'not-a-date'].forEach((eligibilityStartAt) => {
      const activity = {
        [f.activityRound]: 'A1',
        [f.activityType]: f.oralGutHealthSurvey,
        ...(eligibilityStartAt !== undefined ? { [f.eligibilityStartAt]: eligibilityStartAt } : {}),
      };
      expect(followupSummaryRows({ followups: [activity] })).toBe('');
    });

    const startedWithoutOpenDate = followupSummaryRows({
      followups: [{
        [f.activityRound]: 'A1',
        [f.activityType]: f.oralGutHealthSurvey,
        surveyTracking: [{ [f.surveyType]: f.oralGutHealthSurvey, [f.surveyStatus]: fieldMapping.started, [f.surveyStartedAt]: '2026-01-20T17:00:00Z' }],
      }, {
        [f.activityRound]: 'A2',
        [f.activityType]: f.abridgedCovidSurvey,
        surveyTracking: [{ [f.surveyType]: f.abridgedCovidSurvey, [f.surveyStatus]: fieldMapping.submitted, [f.surveySubmittedAt]: '2026-02-20T17:00:00Z' }],
      }],
    });
    expect(cells(startedWithoutOpenDate)).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', 'Started', '01/20/2026']));
    expect(cells(startedWithoutOpenDate)).toEqual(expect.arrayContaining(['A2', 'Abridged COVID', 'Submitted', '02/20/2026']));
  });

  it('renders N/A date when started or submitted 4-month survey timestamps are missing', () => {
    const html = followupSummaryRows({
      followups: [{
        [f.activityRound]: 'A1',
        [f.activityType]: f.oralGutHealthSurvey,
        [f.eligibilityStartAt]: '2026-01-01T00:00:00Z',
        surveyTracking: [{ [f.surveyType]: f.oralGutHealthSurvey, [f.surveyStatus]: fieldMapping.started }],
      }, {
        [f.activityRound]: 'A2',
        [f.activityType]: f.abridgedCovidSurvey,
        [f.eligibilityStartAt]: '2026-01-01T00:00:00Z',
        surveyTracking: [{ [f.surveyType]: f.abridgedCovidSurvey, [f.surveyStatus]: fieldMapping.submitted }],
      }],
    });

    expect(cells(html)).toEqual(expect.arrayContaining(['A1', 'Oral & Gut Health', 'Survey', '4-mo', 'Started', 'N/A']));
    expect(cells(html)).toEqual(expect.arrayContaining(['A2', 'Abridged COVID', 'Survey', '4-mo', 'Submitted', 'N/A']));
  });
});
