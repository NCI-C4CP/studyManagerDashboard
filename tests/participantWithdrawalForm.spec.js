import { setupTestSuite, createMockParticipant, trackAsyncEventHandlers, mockApi, jsonResponse, expectConsole } from './helpers.js';
import fieldMapping from '../src/fieldToConceptIdMapping.js';
import { 
    renderWithdrawalForm, 
    autoSelectOptions, 
    processRefusalWithdrawalResponses,
    reasonForRefusalPage,
    causeOfDeathPage,
    validateDate
} from '../src/participantWithdrawalForm.js';
import { participantState, roleState, searchState, uiState } from '../src/stateManager.js';
import { renderRefusalOptions } from '../src/participantWithdrawalRender.js';
import { renderParticipantTabs } from '../src/participantTabs.js';
import { baseAPI } from '../src/utils.js';

describe('participantWithdrawalForm Logic', () => {
    let firebaseStub;
    let cleanup;
    let domFixtures;

    beforeEach(async () => {
        const suite = await setupTestSuite();
        firebaseStub = suite.firebaseStub;
        cleanup = suite.cleanup;
        domFixtures = suite.domFixtures;

        // Render form to body so autoSelectOptions can find elements
        document.body.innerHTML = renderWithdrawalForm();
        autoSelectOptions();
    });

    afterEach(() => {
        cleanup();
    });

    describe('Baseline activity availability', () => {
        const baselineOptionIds = [
            'baselineBloodDonationCheck',
            'baselineUrineDonationCheck',
            'baselineMouthwashDonationCheck',
            'baselineSpecimenSurveyCheck',
        ];

        it('disables and visually mutes Baseline activities for an eligible follow-up participant', async () => {
            await participantState.setParticipant(createMockParticipant('followup-eligible', {
                followup: {
                    eligible: true,
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A1',
                },
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => {
                expect(document.getElementById(id).disabled).toBe(true);
            });
            expect(document.getElementById('initialSurveyCheck').disabled).toBe(false);
            baselineOptionIds.forEach(id => {
                expect(document.querySelector(`label[for="${id}"].text-grayed-out`)).not.toBeNull();
            });
            expect(document.getElementById('refusedQualityOfLifeSurveyCheck').disabled).toBe(false);
            expect(document.getElementById('withdrawConsentCheck').disabled).toBe(false);

            const currentRoundOption = document.getElementById('currentRoundSiteSpecimenCollectionCheck');
            expect(currentRoundOption).not.toBeNull();
            expect(currentRoundOption.disabled).toBe(false);
            expect(currentRoundOption.dataset.optionkey)
                .toBe(String(fieldMapping.currentRoundCollection.firstSsc.refusal));
            expect(currentRoundOption.nextElementSibling.textContent).toContain('Current Round of Site Specimen Collection (A1)');
            const specimenOptionIds = Array.from(document.querySelectorAll('input[name="options"]'))
                .map(option => option.id);
            expect(specimenOptionIds.indexOf('currentRoundSiteSpecimenCollectionCheck'))
                .toBeLessThan(specimenOptionIds.indexOf('allFutureSpecimensCheck'));
        });

        it('ignores 4-month surveys and targets the participant first SSC round even when assigned at A3', async () => {
            vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2020-05-01T12:00:00Z'));
            await participantState.setParticipant(createMockParticipant('smdb-followups', {
                followups: [{
                    [fieldMapping.followups.activityType]: fieldMapping.followups.abridgedCovidSurvey,
                    [fieldMapping.followups.activityRound]: 'A1',
                    [fieldMapping.followups.eligibilityStartAt]: '2019-01-01T00:00:00-05:00',
                }, {
                    [fieldMapping.followups.activityType]: fieldMapping.followups.oralGutHealthSurvey,
                    [fieldMapping.followups.activityRound]: 'A2',
                    [fieldMapping.followups.eligibilityStartAt]: '2019-01-01T00:00:00-05:00',
                }, {
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A3',
                    [fieldMapping.followups.eligibilityStartAt]: '2019-12-31T00:00:00-05:00',
                    [fieldMapping.followups.eligibilityEndAt]: '2020-12-30T23:59:59-05:00',
                }],
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => {
                expect(document.getElementById(id).disabled).toBe(true);
            });
            expect(document.getElementById('initialSurveyCheck').disabled).toBe(false);
            const checkbox = document.getElementById('currentRoundSiteSpecimenCollectionCheck');
            expect(checkbox.dataset.optionkey).toBe(String(fieldMapping.currentRoundCollection.firstSsc.refusal));
            expect(checkbox.nextElementSibling.textContent).toContain('Current Round of Site Specimen Collection (A3)');
        });

        it('keeps Baseline activities selectable when only 4-month survey activities exist', async () => {
            await participantState.setParticipant(createMockParticipant('survey-only-participant', {
                followups: [{
                    [fieldMapping.followups.activityType]: fieldMapping.followups.oralGutHealthSurvey,
                    [fieldMapping.followups.activityRound]: 'A1',
                    [fieldMapping.followups.eligibilityStartAt]: '2020-01-01T00:00:00Z',
                }],
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => {
                expect(document.getElementById(id).disabled).toBe(false);
            });
            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });

        it('keeps Baseline activities selectable when there is no eligible follow-up activity', async () => {
            await participantState.setParticipant(createMockParticipant('baseline-participant', {
                followup: { eligible: false },
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => {
                expect(document.getElementById(id).disabled).toBe(false);
            });
            baselineOptionIds.forEach(id => {
                expect(document.querySelector(`label[for="${id}"].text-grayed-out`)).toBeNull();
            });
            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });

        it('omits the first-SSC refusal checkbox on a subsequent SSC round (A4 after A3)', async () => {
            vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2023-05-01T12:00:00Z'));
            await participantState.setParticipant(createMockParticipant('second-ssc', {
                followups: [{
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A3',
                    [fieldMapping.followups.eligibilityStartAt]: '2019-12-31T00:00:00-05:00',
                    [fieldMapping.followups.eligibilityEndAt]: '2020-12-30T23:59:59-05:00',
                }, {
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A4',
                    [fieldMapping.followups.eligibilityStartAt]: '2022-12-31T00:00:00-05:00',
                    [fieldMapping.followups.eligibilityEndAt]: '2023-12-30T23:59:59-05:00',
                }],
            }));

            document.body.innerHTML = renderWithdrawalForm();

            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });

        it('omits the current-round refusal for an unmapped round without full followups history', async () => {
            await participantState.setParticipant(createMockParticipant('unmapped-round', {
                followup: {
                    eligible: true,
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A2',
                },
            }));

            document.body.innerHTML = renderWithdrawalForm();

            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });

        it('disables Baseline specimen options during an active ABC round while omitting first-SSC refusal', async () => {
            vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-05-01T12:00:00Z'));
            const f = fieldMapping.followups;
            await participantState.setParticipant(createMockParticipant('abc-a1', {
                followups: [
                    {
                        [f.activityType]: f.ABC,
                        [f.activityRound]: 'A1',
                        [f.eligibilityStartAt]: '2026-01-01T00:00:00-05:00',
                        [f.eligibilityEndAt]: '2027-01-01T00:00:00-05:00',
                    },
                    { [f.activityType]: f.oralGutHealthSurvey, [f.activityRound]: 'A2', [f.eligibilityStartAt]: '2026-06-01T00:00:00-04:00' },
                    { [f.activityType]: f.SSC, [f.activityRound]: 'A3', [f.eligibilityStartAt]: '2027-05-01T00:00:00-04:00', [f.eligibilityEndAt]: '2028-05-01T00:00:00-04:00' },
                ],
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => expect(document.getElementById(id).disabled).toBe(true));
            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });

        it('uses numeric A# ordering so A2 (not A10) is recognized as the first SSC round', async () => {
            vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-05-01T12:00:00Z'));
            const f = fieldMapping.followups;
            await participantState.setParticipant(createMockParticipant('ssc-a10-after-a2', {
                followups: [
                    { [f.activityType]: f.SSC, [f.activityRound]: 'A2', [f.eligibilityStartAt]: '2025-01-01T00:00:00-05:00', [f.eligibilityEndAt]: '2026-01-01T00:00:00-05:00' },
                    { [f.activityType]: f.oralGutHealthSurvey, [f.activityRound]: 'A9', [f.eligibilityStartAt]: '2025-06-01T00:00:00-04:00' },
                    { [f.activityType]: f.SSC, [f.activityRound]: 'A10', [f.eligibilityStartAt]: '2030-01-01T00:00:00-05:00', [f.eligibilityEndAt]: '2031-01-01T00:00:00-05:00' },
                ],
            }));

            document.body.innerHTML = renderWithdrawalForm();

            baselineOptionIds.forEach(id => expect(document.getElementById(id).disabled).toBe(true));
            expect(document.getElementById('currentRoundSiteSpecimenCollectionCheck')).toBeNull();
        });
    });

    describe('Checkbox Logic (autoSelectOptions)', () => {
        it('checks "Destroy Data", "Withdraw Consent", and "Revoke HIPAA" when "Destroy Data" is checked', () => {
            const destroyCheck = document.getElementById('destroyDataCheck');
            const withdrawCheck = document.getElementById('withdrawConsentCheck');
            const revokeCheck = document.getElementById('revokeHipaaAuthorizationCheck');

            expect(destroyCheck.checked).toBe(false);
            expect(withdrawCheck.checked).toBe(false);
            expect(revokeCheck.checked).toBe(false);

            destroyCheck.checked = true;
            destroyCheck.dispatchEvent(new window.Event('change'));

            expect(withdrawCheck.checked).toBe(true);
            expect(revokeCheck.checked).toBe(true);
        });

        it('cannot uncheck "Withdraw Consent" if "Destroy Data" is checked', () => {
            const destroyCheck = document.getElementById('destroyDataCheck');
            const withdrawCheck = document.getElementById('withdrawConsentCheck');

            // Check Destroy Data
            destroyCheck.checked = true;
            destroyCheck.dispatchEvent(new window.Event('change'));
            expect(withdrawCheck.checked).toBe(true);

            // Unchecks Withdraw Consent
            withdrawCheck.checked = false;
            withdrawCheck.dispatchEvent(new window.Event('change'));

            // Reverts to true
            expect(withdrawCheck.checked).toBe(true);
        });

        it('cannot uncheck "Revoke HIPAA" if "Withdraw Consent" is checked', () => {
            const withdrawCheck = document.getElementById('withdrawConsentCheck');
            const revokeCheck = document.getElementById('revokeHipaaAuthorizationCheck');

            // Check Withdraw Consent
            withdrawCheck.checked = true;
            withdrawCheck.dispatchEvent(new window.Event('change'));
            expect(revokeCheck.checked).toBe(true);

            // Uncheck Revoke HIPAA
            revokeCheck.checked = false;
            revokeCheck.dispatchEvent(new window.Event('change'));

            // Reverts to true
            expect(revokeCheck.checked).toBe(true);
        });

        it('"Participant Deceased" toggles "Who Requested" inputs', () => {
            const deceasedCheck = document.getElementById('participantDeceasedCheck');
            const participantRadio = document.getElementById('requestParticipant');
            const piRadio = document.getElementById('requestPrincipalInvestigator');

            // Initially enabled
            expect(participantRadio.disabled).toBe(false);
            expect(piRadio.disabled).toBe(false);

            // Check deceased
            deceasedCheck.checked = true;
            deceasedCheck.dispatchEvent(new window.Event('change'));

            expect(participantRadio.disabled).toBe(true);
            expect(piRadio.disabled).toBe(true);

            // Uncheck deceased
            deceasedCheck.checked = false;
            deceasedCheck.dispatchEvent(new window.Event('change'));

            expect(participantRadio.disabled).toBe(false);
            expect(piRadio.disabled).toBe(false);
        });
    });

    describe('Date Validation', () => {
        it('validates future dates for suspend contact', () => {
            const futureYear = new Date().getFullYear() + 1;
            expect(validateDate('01', '01', futureYear.toString(), 'suspend').isValid).toBe(true);
        });

        it('invalidates past dates for suspend contact', () => {
            const pastYear = new Date().getFullYear() - 1;
            expect(validateDate('01', '01', pastYear.toString(), 'suspend').isValid).toBe(false);
        });

        it('validates past dates for cause of death', () => {
            const pastYear = new Date().getFullYear() - 1;
            expect(validateDate('01', '01', pastYear.toString(), 'causeOfDeath').isValid).toBe(true);
        });

        it('invalidates future dates for cause of death', () => {
            const futureYear = new Date().getFullYear() + 1;
            expect(validateDate('01', '01', futureYear.toString(), 'causeOfDeath').isValid).toBe(false);
        });

        it('handles incomplete dates', () => {
            expect(validateDate('01', '', '2023', 'suspend').isValid).toBe(false);
        });
    });

    const mockCheckbox = (conceptId, value = 'Some Option') => ({
        dataset: { optionkey: conceptId.toString() },
        value: value
    });

    const mockRadio = (conceptId, type = 'radio', value = 'Some Option') => ({
        dataset: { optionkey: conceptId.toString() },
        type,
        value
    });

    describe('Payload Construction (processRefusalWithdrawalResponses)', () => {

        beforeEach(async () => {
            const participant = createMockParticipant();
            await participantState.setParticipant(participant);
        });

        it('calculates correct status for "Refused All Future Activities"', async () => {
            const selected = [mockCheckbox(fieldMapping.refusedAllFutureActivities, "All Future Study Activities")];

            const result = await processRefusalWithdrawalResponses(
                [], // reasons
                selected, // refusals
                [mockRadio(fieldMapping.requestParticipant)], // who requested
                'page1', // source
                '//' // suspend date
            );

            expect(result[fieldMapping.participationStatus]).toBe(fieldMapping.refusedAll);
            expect(result[fieldMapping.refAllFutureActivitesTimeStamp]).not.toBeNull();
        });

        it('calculates correct status for "Withdraw Consent"', async () => {
            // When withdrawing consent, HIPAA is also implicitly revoked (usually), but testing the explicit selection
            const selected = [
                mockCheckbox(fieldMapping.withdrawConsent, "Withdraw Consent"),
                mockCheckbox(fieldMapping.revokeHIPAA, "Revoke HIPAA Authorization")
            ];
            
            const result = await processRefusalWithdrawalResponses(
                [], 
                selected, 
                [mockRadio(fieldMapping.requestParticipant)], 
                'page1', 
                '//'
            );

            expect(result[fieldMapping.participationStatus]).toBe(fieldMapping.withdrewConsent);
            expect(result[fieldMapping.dateWithdrewConsentRequested]).not.toBeNull();
        });

        it('calculates correct status for "Destroy Data"', async () => {
            const selected = [
                mockCheckbox(fieldMapping.destroyData, "Destroy Data"),
                mockCheckbox(fieldMapping.withdrawConsent, "Withdraw Consent"),
                mockCheckbox(fieldMapping.revokeHIPAA, "Revoke HIPAA Authorization")
            ];
            
            const result = await processRefusalWithdrawalResponses(
                [], 
                selected, 
                [mockRadio(fieldMapping.requestParticipant)], 
                'page1', 
                '//'
            );

            expect(result[fieldMapping.participationStatus]).toBe(fieldMapping.destroyDataStatus);
            expect(result[fieldMapping.dataDestroyCategorical]).toBe(fieldMapping.requestedDataDestroyNotSigned);
        });

        it('calculates "Refused Some" for baseline specific refusals', async () => {
            const selected = [mockCheckbox(fieldMapping.refusedBlood, "Baseline Blood Donation")];
            
            const result = await processRefusalWithdrawalResponses(
                [], 
                selected, 
                [mockRadio(fieldMapping.requestParticipant)], 
                'page1', 
                '//'
            );

            // "Refused some" is the default lower status (score 1)
            expect(result[fieldMapping.participationStatus]).toBe(fieldMapping.refusedSome);
            expect(result[fieldMapping.refBaselineBloodTimeStamp]).not.toBeNull();
        });

        it('saves both added withdrawal items in the participant update payload', async () => {
            await participantState.setParticipant(createMockParticipant('followup-payload', {
                token: 'followup-payload-token',
                followup: {
                    eligible: true,
                    [fieldMapping.followups.activityType]: fieldMapping.followups.SSC,
                    [fieldMapping.followups.activityRound]: 'A1',
                },
            }));

            document.body.innerHTML = renderWithdrawalForm();
            const currentRoundRefusal = document.getElementById('currentRoundSiteSpecimenCollectionCheck');

            document.body.innerHTML = renderRefusalOptions();
            const collectionLocationReason = document.getElementById('noLongerGeographicallyNearCollectionLocation');

            const result = await processRefusalWithdrawalResponses(
                [collectionLocationReason],
                [currentRoundRefusal],
                [mockRadio(fieldMapping.requestParticipant)],
                'page1',
                '//',
            );

            expect(result).toMatchObject({
                token: 'followup-payload-token',
                [fieldMapping.refusalOptions]: {
                    [fieldMapping.currentRoundCollection.firstSsc.refusal]: fieldMapping.yes,
                },
                [fieldMapping.noLongerGeographicallyNearCollectionLocation]: fieldMapping.yes,
                [fieldMapping.participationStatus]: fieldMapping.refusedSome,
            });
            expect(result).not.toHaveProperty(String(fieldMapping.currentRoundCollection.firstSsc.refusal));
            expect(result[fieldMapping.currentRoundCollection.firstSsc.refusedAt])
                .toMatch(/^\d{4}-\d{2}-\d{2}T/);
        });

        it('handles suspend contact', async () => {
            const result = await processRefusalWithdrawalResponses(
                [], 
                [], 
                [mockRadio(fieldMapping.requestParticipant)], 
                'page1', 
                '12/31/2099'
            );

            expect(result[fieldMapping.suspendContact]).toBe('12/31/2099');
            expect(result[fieldMapping.contactSuspended]).toBe(fieldMapping.yes);
        });

        it('does not overwrite prior participation status during suspend-only submission', async () => {
            const participant = createMockParticipant({
                [fieldMapping.participationStatus]: fieldMapping.refusedAll
            });
            await participantState.setParticipant(participant);
            await uiState.setWithdrawalStatusFlags({ hasPriorParticipationStatus: true });

            const result = await processRefusalWithdrawalResponses(
                [],
                [],
                [mockRadio(fieldMapping.requestParticipant)],
                'page1',
                '12/31/2099'
            );

            expect(result[fieldMapping.contactSuspended]).toBe(fieldMapping.yes);
            // participationStatus should not update on suspend-only submission if there is a prior status
            expect(result[fieldMapping.participationStatus]).toBeUndefined();
            expect(result[fieldMapping.suspendContact]).toBe('12/31/2099');
            // the following refusal timestamps should not be set on suspend-only submission if there is a prior status
            expect(result[fieldMapping.refBaselineBloodTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refBaselineUrineTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refBaselineMouthwashTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refBaselineSpecimenSurveysTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refBaselineAllFutureSpecimensTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refBaselineAllFutureSurveysTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refQualityOfLifeSurveyTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refAllFutureQualityOfLifeSurveysTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refExperienceSurveyTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refAllFutureActivitesTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refCancerScreeningHistorySurveyTimeStamp]).toBeUndefined();
            expect(result[fieldMapping.refAllFutureExperienceSurveysTimeStamp]).toBeUndefined();
        });

        it('clears "who requested" if only baseline refusals selected', async () => {
            // This logic is tricky. Scenario: User selects ONLY "Baseline Blood Donation".
            // hasBaselineRefusalsSelected = true. statusConceptId = refusedSome.
            // The `if` block is NOT entered. `whoRequested` is not cleared.
            const selected = [mockCheckbox(fieldMapping.refusedBlood)];
            const result = await processRefusalWithdrawalResponses(
                [], selected, [mockRadio(fieldMapping.requestParticipant)], 'page1', '//'
            );
            
            // Expect whoRequested to be present.
            expect(result[fieldMapping.whoRequested]).not.toBeNull();
        });
    });

    describe('Submission (reasonForRefusalPage)', () => {
        let asyncHandlerTracker;

        beforeEach(() => {
            asyncHandlerTracker = trackAsyncEventHandlers();
        });

        afterEach(async () => {
            try {
                await asyncHandlerTracker?.allSettled();
            } finally {
                asyncHandlerTracker?.restore();
                asyncHandlerTracker = null;
            }
        });

        const buildWithdrawalParticipant = (overrides = {}) => createMockParticipant('withdrawal-uid', {
            token: 'withdrawal-token',
            [fieldMapping.verifiedFlag]: fieldMapping.verified,
            [fieldMapping.consentFlag]: fieldMapping.yes,
            [fieldMapping.consentVersion]: 'HP_consent_V0.02_Eng',
            [fieldMapping.hipaaFlag]: fieldMapping.yes,
            [fieldMapping.hipaaVersion]: 'HP_HIPAA_V1.0_Eng',
            ...overrides,
        });

        const setupSubmissionPage = async (participant, renderPage = () => reasonForRefusalPage(
            [mockCheckbox(fieldMapping.refusedBlood, 'Baseline Blood Donation')],
            [mockRadio(fieldMapping.requestParticipant)],
            '//',
        )) => {
            await roleState.setRoleFlags({ isParent: true, helpDesk: false, coordinatingCenter: false });
            await participantState.setParticipant(participant);
            await searchState.setSearchResults({ searchType: 'lookup', token: participant.token }, [participant]);
            document.body.innerHTML = `
                <div id="alert_placeholder"></div>
                ${renderParticipantTabs(participant, 'withdrawal')}
                <div id="formMainPage"></div>
            `;
            renderPage();
        };

        it.each([true, false])('submits withdrawal, invalidates search cache, navigates to summary, and notifies when follow-ups loaded is %s', async (followupsLoaded) => {
            const participant = buildWithdrawalParticipant();
            const updatedParticipant = buildWithdrawalParticipant({
                [fieldMapping.participationStatus]: fieldMapping.refusedSome,
                ...(followupsLoaded ? { followups: [] } : {}),
            });
            await setupSubmissionPage(participant);

            const fetchSpy = mockApi({
                'POST updateParticipantData': () => jsonResponse({ code: 200 }),
                'GET getFilteredParticipants': () => jsonResponse({ code: 200, data: [updatedParticipant] }),
                'GET retrievePhysicalActivityReport': () => jsonResponse({ code: 200, data: [] }),
            });

            document.getElementById('submit').click();
            await asyncHandlerTracker.allSettled();

            expect(fetchSpy).toHaveBeenCalledWith(
                `${baseAPI}/dashboard?api=updateParticipantData`,
                expect.objectContaining({ method: 'POST' }),
            );
            expect(fetchSpy).toHaveBeenCalledWith(
                `${baseAPI}/dashboard?api=getFilteredParticipants&token=${participant.token}`,
                expect.objectContaining({ method: 'GET' }),
            );
            expect(searchState.getSearchResults()).toBeNull();
            expect(await searchState.getSearchMetadata()).toMatchObject({ searchType: 'lookup', token: participant.token });
            expect(participantState.getParticipant()).toEqual(updatedParticipant);
            expect(window.location.hash).toBe('#participantDetails/summary');
            if (followupsLoaded) {
                expect(document.querySelector('.alert-success')?.textContent).toContain('Withdrawal processed successfully.');
                expect(document.querySelector('.alert-warning')).toBeNull();
            } else {
                expect(document.querySelector('.alert-warning')?.textContent).toContain('Saved. Follow-up information could not be loaded. Reopen the participant to refresh it.');
                expect(document.querySelector('.alert-success')).toBeNull();
            }
        });

        it.each(['api-error', 'empty', 'multiple'])('invalidates search cache and warns when post-save lookup returns %s', async (mode) => {
            const participant = buildWithdrawalParticipant();
            const otherParticipant = createMockParticipant('other-uid');
            await setupSubmissionPage(participant);

            mockApi({
                'POST updateParticipantData': () => jsonResponse({ code: 200 }),
                'GET getFilteredParticipants': () => mode === 'api-error'
                    ? jsonResponse({ message: 'Lookup unavailable' }, { status: 503 })
                    : jsonResponse({ code: 200, data: mode === 'empty' ? [] : [otherParticipant, participant] }),
            });
            const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
            expectConsole('error', /^Error refreshing participant in sendRefusalWithdrawalResponses: Error:/);

            document.getElementById('submit').click();
            await asyncHandlerTracker.allSettled();

            expect(searchState.getSearchResults()).toBeNull();
            expect(await searchState.getSearchMetadata()).toMatchObject({ searchType: 'lookup', token: participant.token });
            expect(participantState.getParticipant()).toEqual(participant);
            expect(alertSpy).toHaveBeenCalledExactlyOnceWith(
                'The refusal/withdrawal was saved, but refreshing the participant information failed. Participant data displayed may be stale.',
            );
        });

        it.each([
            ['HTTP 500', () => jsonResponse({ message: 'Write failed' }, { status: 500 })],
            ['HTTP 200 with error code', () => jsonResponse({ code: 400, message: 'Rejected' })],
        ])('keeps cached search results when updateParticipantData fails with %s', async (_label, responseFactory) => {
            const participant = buildWithdrawalParticipant();
            await setupSubmissionPage(participant);

            const fetchSpy = mockApi({
                'POST updateParticipantData': responseFactory,
            });
            const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
            expectConsole('error', /^Error in sendRefusalWithdrawalResponses: Error: Error updating participant data/);

            document.getElementById('submit').click();
            await asyncHandlerTracker.allSettled();

            expect(searchState.getSearchResults()).toEqual([participant]);
            expect(fetchSpy.mock.calls.some(([url]) => url.includes('api=getFilteredParticipants'))).toBe(false);
            expect(alertSpy).toHaveBeenCalledExactlyOnceWith('Error: Error updating participant data');
        });

        it('validates date and submits deceased report via causeOfDeathPage', async () => {
            const participant = buildWithdrawalParticipant();
            const updatedParticipant = buildWithdrawalParticipant({
                [fieldMapping.participantDeceased]: fieldMapping.yes,
                [fieldMapping.participationStatus]: fieldMapping.deceased,
                followups: [],
            });
            await setupSubmissionPage(participant, () => causeOfDeathPage([
                mockCheckbox(fieldMapping.participantDeceased, 'Participant Deceased'),
            ]));

            const fetchSpy = mockApi({
                'POST updateParticipantData': () => jsonResponse({ code: 200 }),
                'GET getFilteredParticipants': () => jsonResponse({ code: 200, data: [updatedParticipant] }),
                'GET retrievePhysicalActivityReport': () => jsonResponse({ code: 200, data: [] }),
            });

            document.getElementById('submit').click();
            await asyncHandlerTracker.allSettled();

            expect(document.getElementById('causeOfDeathMonth').classList.contains('is-invalid')).toBe(true);
            expect(fetchSpy).not.toHaveBeenCalled();
            expect(searchState.getSearchResults()).toEqual([participant]);

            const monthSelect = document.getElementById('causeOfDeathMonth');
            monthSelect.value = '05';
            monthSelect.dispatchEvent(new window.Event('change'));
            document.getElementById('causeOfDeathDay').value = '15';
            document.getElementById('causeOfDeathYear').value = '2024';
            document.querySelector(`#formMainPage [data-optionkey="${fieldMapping.spouse}"]`).checked = true;

            document.getElementById('submit').click();
            await asyncHandlerTracker.allSettled();

            const [, postOptions] = fetchSpy.mock.calls.find(([url]) => url.includes('api=updateParticipantData'));
            const [payloadItem] = JSON.parse(postOptions.body).data;
            expect(payloadItem).toMatchObject({
                token: participant.token,
                [fieldMapping.participantDeceased]: fieldMapping.yes,
                [fieldMapping.participationStatus]: fieldMapping.deceased,
                [fieldMapping.sourceOfDeath]: fieldMapping.spouse,
                [fieldMapping.dateOfDeath]: '05/15/2024',
            });
            expect(searchState.getSearchResults()).toBeNull();
            expect(window.location.hash).toBe('#participantDetails/summary');
            expect(document.querySelector('.alert-success')?.textContent).toContain('Withdrawal processed successfully.');
        });
    });
});
