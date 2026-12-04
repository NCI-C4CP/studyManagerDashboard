import { formatUTCDate, getFirstSscRound, isCollectionActivity } from './utils.js';
import { surveyFlagToDateMapping } from './idsToName.js';
import fieldMapping from './fieldToConceptIdMapping.js';

/**
 * Mapping rules for the participant summary table.
 * Ordered based on table rows.
 * Specs location (10/2025): https://nih.app.box.com/file/1940543138318
 */

// Icon and color constants for Icon table column.
const ICONS = {
    CHECKMARK: "fa-solid fa-check fa-2x",
    HASHTAG: "fa-solid fa-hashtag fa-2x",
    X: "fa-solid fa-xmark fa-2x",
};

const COLORS = {
    GREEN: "icon--success",
    ORANGE: "icon--warning",
    RED: "icon--error",
};

/**
 * Formats the calendar date encoded in an ISO datetime without converting its timezone.
 *
 * @param {string} isoDateTime ISO datetime.
 * @returns {string} Date formatted as MM/DD/YYYY, or N/A for a missing/invalid value.
 */
const formatISOCalendarDate = (isoDateTime) => {
    const match = typeof isoDateTime === 'string'
        ? isoDateTime.match(/^(\d{4})-(\d{2})-(\d{2})T/)
        : null;
    return match ? `${match[2]}/${match[3]}/${match[1]}` : 'N/A';
};

/**
 * ENROLLMENT / AGREEMENT
 */

export const consentHandler = (participant) => {
    const isSigned = participant && participant[fieldMapping.consentFlag] === fieldMapping.yes;
    const icon = isSigned ? ICONS.CHECKMARK : ICONS.X;
    const color = isSigned ? COLORS.GREEN : COLORS.RED;
    const status = isSigned ? "Signed" : "Not Signed";
    const date = isSigned ? (participant[fieldMapping.consentDate] && formatUTCDate(participant[fieldMapping.consentDate])) : "N/A";
    const version = isSigned ? participant[fieldMapping.consentVersion] : "N/A";
    const extra = isSigned
        ? '<a class="link--action" target="_blank" id="downloadCopy">Download Link</a>'
        : '<span class="link--disabled">Download Link</span>';
    return getTemplateRow(icon, color, "Enrollment", "Agreement", "Consent", status, date, version, "N/A", extra);
}

export const hipaaHandler = (participant) => {
    const isSigned = participant && participant[fieldMapping.hipaaFlag] === fieldMapping.yes;
    const icon = isSigned ? ICONS.CHECKMARK : ICONS.X;
    const color = isSigned ? COLORS.GREEN : COLORS.RED;
    const status = isSigned ? "Signed" : "Not Signed";
    const date = isSigned ? (participant[fieldMapping.hipaaDate] && formatUTCDate(participant[fieldMapping.hipaaDate])) : "N/A";
    const version = isSigned ? participant[fieldMapping.hipaaVersion] : "N/A";
    const extra = isSigned
        ? '<a class="link--action" target="_blank" id="downloadCopyHIPAA">Download Link</a>'
        : '<span class="link--disabled">Download Link</span>';
    return getTemplateRow(icon, color, "Enrollment", "Agreement", "HIPAA", status, date, version, "N/A", extra);
}

export const userProfile = (participant) => {
    let icon = ICONS.X;
    let color = COLORS.RED;
    let status = "Not Submitted";
    let date = "N/A";
    let refused = "N/A";

    if (participant[fieldMapping.userProfileFlag] === fieldMapping.yes) {
        icon = ICONS.CHECKMARK;
        color = COLORS.GREEN;
        status = "Submitted";
        date = formatUTCDate(participant[fieldMapping.userProfileDateTime]);
        refused = "N";
    }

    return getTemplateRow(icon, color, "Enrollment", "N/A", "User Profile", status, date, "N/A", refused, "N/A");
}

export const verificationStatus = (participant) => {
    let icon = ICONS.X;
    let color = COLORS.RED;
    let status = "N/A";
    let verificationDate = formatUTCDate(participant?.[fieldMapping.verficationDate]) || "N/A";

    if (participant) {
        const verificationFlag = participant[fieldMapping.verifiedFlag];

        if (verificationFlag === fieldMapping.cannotBeVerified) {
            status = "Cannot Be Verified";
        
        } else if (verificationFlag === fieldMapping.noLongerEnrolling) {
            status = "No Longer Enrolling";
        
        } else if (verificationFlag === fieldMapping.duplicate) {
            status = "Duplicate";

        } else if (verificationFlag === fieldMapping.notYetVerified) {
            icon = ICONS.HASHTAG;
            color = COLORS.ORANGE;
            status = "Not yet Verified";
            verificationDate = "N/A";

        } else if (verificationFlag === fieldMapping.outreachTimedout) {
            icon = ICONS.HASHTAG;
            color = COLORS.ORANGE;
            status = "Outreach Timed Out";

        } else if (verificationFlag === fieldMapping.verified) {
            icon = ICONS.CHECKMARK;
            color = COLORS.GREEN;
            status = "Verified";       
        
        } else {
            status = "Error: unhandled status in verificationStatus"
        }
    }

    return getTemplateRow(icon, color, "Enrollment", "N/A", "Verification Status", status, verificationDate, "N/A", "N", "N/A");
}

/**
 * SURVEYS
 */

export const baselineBOHSurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSurvey] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.bohStatusFlag);

    return getTemplateRow(icon, color, "Baseline", "Survey", "BOH", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineMRESurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSurvey] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.mreStatusFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "MRE", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineSASSurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSurvey] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.sasStatusFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "SAS", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineLAWSurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSurvey] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.lawStatusFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "LAW", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineSSN = (participant) => {
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.ssnStatusFlag);

    return getTemplateRow(icon, color, "Baseline", "Survey", "SSN", itemStatus, date, "N/A", "N", "N/A");
}

const futureSurveysRefused = participant => participant[fieldMapping.refusedAllFutureActivities] === fieldMapping.yes
        || participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys] === fieldMapping.yes;

export const baselineCOVIDSurvey = (participant) => {
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.covidFlag);
    const hasProgress = [fieldMapping.started, fieldMapping.submitted].includes(participant[fieldMapping.covidFlag]);

    return getTemplateRow(
        hasProgress ? icon : ICONS.X,
        hasProgress ? color : COLORS.RED,
        "Baseline",
        "Survey",
        "Standalone COVID (Sunset)",
        hasProgress ? itemStatus : "Not Eligible",
        hasProgress ? date : "N/A",
        "N/A",
        futureSurveysRefused(participant) ? "Y" : "N",
        "N/A",
    );
}

export const baselineResearchBUMSurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSpecimenSurveys] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.combinedBoodUrineMouthwashSurvey);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "Research B/U/M", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineClinicalBloodUrineSurvey = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedSpecimenSurveys] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.bloodUrineSurveyFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "Clinical Blood/Urine", itemStatus, date, "N/A", refusal, "N/A");
}

export const baselineHomeMouthwashSurvey = (participantModule) => {
    const refusal = participantModule[fieldMapping.refusalOptions]?.[fieldMapping.refusedSpecimenSurveys] === fieldMapping.yes ? 'Y' : 'N';
    const { icon, color, itemStatus, date } = getSurveyStatus(participantModule, fieldMapping.mouthwashSurveyFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "Home Mouthwash", itemStatus, date, "N/A", refusal, "N/A");
};

export const baselineMenstrualSurvey = (participant) => {
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.menstrualFlag);
    
    return getTemplateRow(icon, color, "Baseline", "Survey", "Menstrual Cycle", itemStatus, date, "N/A", "N", "N/A");
}

export const baselinePromisSurvey = (participant) => {
    const refusedAllFutureSurveys = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = participant[fieldMapping.refusedAllFutureActivities];
    const refusedQualityOfLifeSurvey = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedQualityOfLifeSurvey];
    const refusal = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes || refusedQualityOfLifeSurvey === fieldMapping.yes ? "Y" : "N";
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.promisSurveyFlag);

    return getTemplateRow(icon, color, "Follow-Up 3-mo", "Survey", "Quality of Life", itemStatus, date, "N/A", refusal, "N/A");
};

export const dhqSurvey = (data) => {
    // Note: There's no DHQ-specific refusal, just the generic refusals that apply to all surveys
    const refusedAllFutureSurveys = data[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = data[fieldMapping.refusedAllFutureActivities];
    const refusal = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes ? "Y" : "N";

    
    let { icon, color, itemStatus, date } = getSurveyStatus(data, fieldMapping.dhqSurveyStatus);

    // Custom properties for the DHQ Row's 'Setting' column
    const dhqUsername = data[fieldMapping.dhqUsername];
    const dhqStudyID = data[fieldMapping.dhqStudyID];
    const setting = dhqUsername && dhqStudyID ? `Username: ${dhqUsername}, Study ID: ${dhqStudyID.replace('study_', ' ')}` : "N/A";
    
    return getTemplateRow(icon, color, "Follow-Up 6-mo", "Survey", "DHQ III", itemStatus, date, setting, refusal, "N/A");
};

export const cancerScreeningHistorySurvey = (data) => {
    const refusedAllFutureSurveys = data[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = data[fieldMapping.refusedAllFutureActivities];
    const refusedCancerScreeningHistorySurvey = data[fieldMapping.refusalOptions]?.[fieldMapping.refusedCancerScreeningHistorySurvey];
    const refused = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes || refusedCancerScreeningHistorySurvey === fieldMapping.yes ? "Y" : "N";
    let { icon, color, itemStatus, date } = getSurveyStatus(data, fieldMapping.cancerScreeningHistorySurveyStatus);

    return getTemplateRow(icon, color, "Follow-Up 9-mo", "Survey", "Cancer Screening History", itemStatus, date, "N/A", refused, "N/A");
};

export const baselineExperienceSurvey = (participant) => {
    const refusedAllFutureSurveys = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = participant[fieldMapping.refusedAllFutureActivities];
    const refusedExperienceSurvey = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedExperienceSurvey];
    const refusal = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes || refusedExperienceSurvey === fieldMapping.yes ? "Y" : "N";
    const { icon, color, itemStatus, date } = getSurveyStatus(participant, fieldMapping.experienceSurvey);

    return getTemplateRow(icon, color, "Cross-Sectional 2024", "Survey", "Connect Experience", itemStatus, date, "N/A", refusal, "N/A");
};

export const baselinePreferenceSurvey = (data) => {
    const refusedAllFutureSurveys = data[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = data[fieldMapping.refusedAllFutureActivities];
    const refused = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes ? "Y" : "N";
    let { icon, color, itemStatus, date } = getSurveyStatus(data, fieldMapping.preferenceSurveyStatus);

    const timeline = "Cross-Sectional 2026";
    const category = "Survey";
    const item = "ROI Preference";
    const setting = "N/A";
    const extra = "N/A";

    return getTemplateRow(icon, color, timeline, category, item, itemStatus, date, setting, refused, extra);
};

export const dietScreenerSurvey = (data) => {
    const refusedAllFutureSurveys = data[fieldMapping.refusalOptions]?.[fieldMapping.refusedFutureSurveys];
    const refusedAllFutureActivities = data[fieldMapping.refusedAllFutureActivities];
    const refused = refusedAllFutureSurveys === fieldMapping.yes || refusedAllFutureActivities === fieldMapping.yes ? "Y" : "N";
    let { icon, color, itemStatus, date } = getSurveyStatus(data, fieldMapping.dietScreenerSurveyStatus);

    const timeline = "Follow-Up 6-mo";
    const category = "Survey";
    const item = "Diet Screener";
    const setting = "N/A";
    const extra = "N/A";

    return getTemplateRow(icon, color, timeline, category, item, itemStatus, date, setting, refused, extra);
};

/**
 * SAMPLES 
 */

export const baselineBloodSample = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedBlood] === fieldMapping.yes ? 'Y' : 'N';
    const baselineBloodCollectedFlag = participant[fieldMapping.baselineBloodCollectedFlag];

    let icon = ICONS.X;
    let iconColor = COLORS.RED;
    let status = 'Not Collected';
    let date = 'N/A';
    let setting = 'N/A';
    
    if (baselineBloodCollectedFlag === fieldMapping.yes) {
        const baselineCollection = participant[fieldMapping.biospecimenCollectionDetail]?.[fieldMapping.biospecimenBaselineCollection];

        icon = ICONS.CHECKMARK;
        iconColor = COLORS.GREEN;
        status = 'Collected';
        date = setSampleDateTime(baselineCollection, fieldMapping.biospecimenBloodCollection, fieldMapping.researchBloodCollectedDateTime, fieldMapping.clinicalBloodCollectedDateTime);
        setting = biospecimenStatus(baselineCollection, fieldMapping.biospecimenBloodCollection, fieldMapping.biospecimenBaselineCollection);
    }

    return getTemplateRow(icon, iconColor, "Baseline", "Sample", "Blood", status, date, setting, refusal, "N/A");
}

export const baselineUrineSample = (participant) => {
    const refusal = participant[fieldMapping.refusalOptions]?.[fieldMapping.refusedUrine] === fieldMapping.yes ? 'Y' : 'N';
    const urineFlag = participant[fieldMapping.urineFlag];

    let icon = ICONS.X;
    let iconColor = COLORS.RED;
    let status = 'Not Collected';
    let date = 'N/A';
    let setting = 'N/A';
    
    if (urineFlag === fieldMapping.yes) {
        const baselineCollection = participant[fieldMapping.biospecimenCollectionDetail]?.[fieldMapping.biospecimenBaselineCollection];
        icon = ICONS.CHECKMARK;
        iconColor = COLORS.GREEN;
        status = 'Collected';
        date = setSampleDateTime(baselineCollection, fieldMapping.biospecimenUrineCollection, fieldMapping.urineDateTime, fieldMapping.clinicalUrineDateTime);
        setting = biospecimenStatus(baselineCollection, fieldMapping.biospecimenUrineCollection, fieldMapping.biospecimenBaselineCollection);
    }

    return getTemplateRow(icon, iconColor, "Baseline", "Sample", "Urine", status, date, setting, refusal, "N/A");
}

export const baselineResearchMouthwashSample = (participant) => {
    return mouthwashSampleTemplate(participant, "Research Mouthwash");
};

export const baselineHomeMouthwashSample = (participant) => {
    return mouthwashSampleTemplate(participant, "Home Mouthwash Initial", fieldMapping.bioKitMouthwash);
};

export const baselineMouthwashR1Sample = (participant) => {
    return mouthwashSampleTemplate(participant, "Home Mouthwash R1", fieldMapping.bioKitMouthwashBL1);
};

export const baselineMouthwashR2Sample = (participant) => {
    return mouthwashSampleTemplate(participant, "Home Mouthwash R2", fieldMapping.bioKitMouthwashBL2);
};

/**
 * PAYMENTS / INCENTIVES
 */

export const baselinePayment = (participantModule) => {
    let template = ``;

    let icon = ICONS.X;
    let iconColor = COLORS.RED;
    let status = 'N/A';
    let date = 'N/A';
    let setting = 'N/A';
    let extra = 'N/A';

    if (participantModule) {
        if (
            participantModule[fieldMapping.paymentRound] &&
            participantModule[fieldMapping.paymentRound][fieldMapping.baselinePayment][fieldMapping.eligiblePayment] === fieldMapping.yes
        ) {
            icon = ICONS.CHECKMARK;
            iconColor = COLORS.GREEN;
            status = 'Eligible';
            date = formatUTCDate(participantModule[fieldMapping.paymentRound][fieldMapping.baselinePayment][fieldMapping.eligiblePaymentRoundTimestamp]);
        } else {
            status = 'Not Eligible';
        }

        if (
            participantModule[fieldMapping.paymentRound] &&
            participantModule[fieldMapping.paymentRound][fieldMapping.baselinePayment][fieldMapping.paymentChosen]
        ) {
            setting = participantModule[fieldMapping.paymentRound][fieldMapping.baselinePayment][fieldMapping.paymentChosen];
        }
        extra = checkIncentiveIssued(participantModule);
    }

    return getTemplateRow(icon, iconColor, "Baseline", "Payment", "N/A", status, date, setting, "N/A", extra);
}

/**
 * Builds participant-summary rows for every eligiblefollow-up activity round.
 *
 * @param {object} participant Participant data enriched with a followups array.
 * @returns {string} Follow-up table rows.
 */
// activityType CIDs identify standalone four-month surveys.
const getFourMonthSurveyMeta = (activity) => {
    const type = activity?.[fieldMapping.followups.activityType];
    if (type === fieldMapping.followups.abridgedCovidSurvey) {
        return { label: 'Abridged COVID', surveyType: fieldMapping.followups.abridgedCovidSurvey };
    }
    if (type === fieldMapping.followups.oralGutHealthSurvey) {
        return { label: 'Oral & Gut Health', surveyType: fieldMapping.followups.oralGutHealthSurvey };
    }
    return null;
};

export const followupSummaryRows = (participant) => {
    const followups = participant?.followups || [];
    const {
        activityRound,
        activityType,
        SSC,
        ABC,
        eligibilityEndAt,
        collectionType,
        blood,
        urine,
        mouthwash,
        sampleCollectedAt,
        biospecimenCollectionTime,
        biospecimenTubeCollected,
        surveyType,
        bloodUrineMouthwashSurvey,
        bloodUrineSurvey,
        menstrualCycleSurvey,
        surveyStatus,
        surveyStartedAt,
        surveySubmittedAt,
    } = fieldMapping.followups;
    const {
        blood: bloodTubeConcepts,
        urine: urineTubeConcepts,
        mouthwash: mouthwashTubeConcepts,
    } = fieldMapping.tubeConcepts;
    const activityTypeLabels = { [SSC]: 'SSC', [ABC]: 'ABC' };
    const areFollowupSurveysRefused = futureSurveysRefused(participant);
    const firstSscRound = getFirstSscRound(participant);

    const renderRow = (rowClass, values) => `
        <tr class="${rowClass}">
            ${getTemplateRow(...values)}
        </tr>`;
    const collectionSettingLabels = {
        [fieldMapping.biospecimenResearch]: 'Research',
        [fieldMapping.biospecimenClinical]: 'Clinical',
        [fieldMapping.biospecimenHome]: 'Home',
    };
    const sampleRow = (activity, typeLabel, tubeConcepts, sampleType, item, rowClass) => {
        const finalizedCollections = activity.biospecimen
            ?.filter(record => record[fieldMapping.collectionIsFinalized] === fieldMapping.yes
                && tubeConcepts.some(tubeConcept =>
                    record[tubeConcept]?.[biospecimenTubeCollected] === fieldMapping.yes,
                )) || [];
        const collection = finalizedCollections
            .filter(record => Number.isFinite(Date.parse(
                record[fieldMapping.collectionFinalizedTimestamp],
            )))
            .sort((first, second) => Date.parse(first[fieldMapping.collectionFinalizedTimestamp])
                - Date.parse(second[fieldMapping.collectionFinalizedTimestamp]))[0]
            || finalizedCollections[0];
        const isCollected = finalizedCollections.length > 0;
        const collectionSetting = collection?.[fieldMapping.biospecimenFlag];
        let collectionDate = 'N/A';
        if (collectionSetting === fieldMapping.biospecimenResearch) {
            collectionDate = formatUTCDate(collection[biospecimenCollectionTime]);
        } else if (collectionSetting === fieldMapping.biospecimenClinical
            && sampleType !== mouthwash) {
            const trackingRecord = activity.collectionsTracking
                ?.filter(record => record[collectionType] === sampleType
                    && Number.isFinite(Date.parse(record[sampleCollectedAt])))
                .sort((first, second) => Date.parse(first[sampleCollectedAt])
                    - Date.parse(second[sampleCollectedAt]))[0];
            collectionDate = trackingRecord ? formatUTCDate(trackingRecord[sampleCollectedAt]) : 'N/A';
        }
        const refusalOptions = participant[fieldMapping.refusalOptions];
        const currentRoundRefusal = activity[activityType] === SSC && activity[activityRound] === firstSscRound
            ? fieldMapping.currentRoundCollection.firstSsc.refusal
            : null;
        const isRefused = participant[fieldMapping.refusedAllFutureActivities] === fieldMapping.yes
            || refusalOptions?.[fieldMapping.refusedFutureSamples] === fieldMapping.yes
            || (currentRoundRefusal && refusalOptions?.[currentRoundRefusal] === fieldMapping.yes);
        const eligibilityEnd = formatISOCalendarDate(activity[eligibilityEndAt]);

        return renderRow(rowClass, [
            isCollected ? ICONS.CHECKMARK : ICONS.X,
            isCollected ? COLORS.GREEN : COLORS.RED,
            activity[activityRound],
            'Sample',
            item,
            isCollected ? 'Collected' : 'Not Collected',
            isCollected ? collectionDate : 'N/A',
            isCollected ? collectionSettingLabels[collectionSetting] || 'N/A' : 'N/A',
            isRefused ? 'Y' : 'N',
            `Eligibility End Date: ${eligibilityEnd}`,
            typeLabel,
        ]);
    };
    const surveyRow = (activity, typeLabel, surveyConcept, item, rowClass) => {
        const survey = activity.surveyTracking?.find(record => record[surveyType] === surveyConcept);
        let icon = ICONS.X;
        let color = COLORS.RED;
        let status = 'Not Started';
        let date = 'N/A';

        if (survey?.[surveyStatus] === fieldMapping.surveyStatus.completed) {
            icon = ICONS.CHECKMARK;
            color = COLORS.GREEN;
            status = 'Submitted';
            date = formatUTCDate(survey[surveySubmittedAt]);
        } else if (survey?.[surveyStatus] === fieldMapping.surveyStatus.started) {
            icon = ICONS.HASHTAG;
            color = COLORS.ORANGE;
            status = 'Started';
            date = formatUTCDate(survey[surveyStartedAt]);
        }

        return renderRow(rowClass, [
            icon,
            color,
            activity[activityRound],
            'Survey',
            item,
            status,
            date,
            'N/A',
            areFollowupSurveysRefused ? 'Y' : 'N',
            'N/A',
            typeLabel,
        ]);
    };
    const paymentRow = (activity, typeLabel, rowClass) => {
        const payment = activity.paymentTracking?.[0] || {};
        const isEligible = Boolean(payment[fieldMapping.eligiblePaymentRoundTimestamp]);
        let extra = 'N/A';
        if (payment[fieldMapping.paymentIssued] === fieldMapping.yes) {
            extra = `Issued on ${formatUTCDate(payment[fieldMapping.datePaymentIssued])}`;
        } else if (payment[fieldMapping.refusedBaselinePayment] === fieldMapping.yes) {
            extra = `Declined on ${formatUTCDate(payment[fieldMapping.refusedBaselinePaymentDate])}`;
        }

        return renderRow(rowClass, [
            isEligible ? ICONS.CHECKMARK : ICONS.X,
            isEligible ? COLORS.GREEN : COLORS.RED,
            activity[activityRound],
            'Payment',
            'Incentive',
            isEligible ? 'Eligible' : 'Not Eligible',
            isEligible ? formatUTCDate(payment[fieldMapping.eligiblePaymentRoundTimestamp]) : 'N/A',
            payment[fieldMapping.paymentChosen] || 'N/A',
            payment[fieldMapping.refusedBaselinePayment] === fieldMapping.yes ? 'Y' : 'N',
            extra,
            typeLabel,
        ]);
    };

    return followups.map(activity => {
        const typeLabel = activityTypeLabels[activity[activityType]] || '';
        const roundNumber = Number.parseInt(activity[activityRound]?.slice(1), 10);
        const rowClass = roundNumber % 2 === 0
            ? 'row-color-followup-light'
            : 'row-color-followup-dark';
        const fourMonthSurvey = getFourMonthSurveyMeta(activity);
        if (fourMonthSurvey) {
            const progress = activity.surveyTracking?.find(row => row[surveyType] === fourMonthSurvey.surveyType);
            const hasProgress = [fieldMapping.started, fieldMapping.submitted].includes(progress?.[surveyStatus]);
            // Hide unopened 4-month rows until eligibilityStartAt, or when participation ended
            // (withdrawal / data destruction) before the survey ever opened.
            if (!hasProgress) {
                const opensAt = Date.parse(activity[fieldMapping.followups.eligibilityStartAt]);
                if (!Number.isFinite(opensAt) || opensAt > Date.now()) return '';
                const endedParticipation = participant[fieldMapping.withdrawConsent] === fieldMapping.yes
                    || participant[fieldMapping.destroyData] === fieldMapping.yes
                    || participant[fieldMapping.dataHasBeenDestroyed] === fieldMapping.yes;
                if (endedParticipation) {
                    const endTimestamps = [
                        participant[fieldMapping.dateWithdrewConsentRequested],
                        participant[fieldMapping.dateDataDestroyRequested],
                        participant[fieldMapping.dateDataDestroy],
                    ].map(Date.parse).filter(Number.isFinite);
                    const endedAt = endTimestamps.length ? Math.min(...endTimestamps) : NaN;
                    if (!Number.isFinite(opensAt) || !Number.isFinite(endedAt) || endedAt < opensAt) return '';
                }
            }
            return surveyRow(activity, fourMonthSurvey.label, fourMonthSurvey.surveyType, '4-mo', rowClass);
        }
        if (!isCollectionActivity(activity)) return '';
        return [
            sampleRow(activity, typeLabel, bloodTubeConcepts, blood, 'Blood', rowClass),
            sampleRow(activity, typeLabel, urineTubeConcepts, urine, 'Urine', rowClass),
            sampleRow(activity, typeLabel, mouthwashTubeConcepts, mouthwash, 'Research Mouthwash', rowClass),
            surveyRow(activity, typeLabel, bloodUrineSurvey, 'Clinical Blood/Urine', rowClass),
            surveyRow(activity, typeLabel, bloodUrineMouthwashSurvey, 'Research B/U/M', rowClass),
            surveyRow(activity, typeLabel, menstrualCycleSurvey, 'Menstrual Cycle', rowClass),
            paymentRow(activity, typeLabel, rowClass),
        ].join('');
    }).join('');
};

/**
 * ROI / REPORTS
 */

export const baselinePhysActReport = (participantModule, reports) => {
    let reportData;
    if (reports && reports.physActReport) {
        reportData = reports.physActReport;
    }

    let icon, iconColor, status, date, refused, extra;
    if (reportData) {
        icon = ICONS.CHECKMARK;
        iconColor = COLORS.GREEN;
        status = 'Available';
        date =  reportData['d_'+fieldMapping.reports.physicalActivity.reportTS] ? formatUTCDate(reportData['d_'+fieldMapping.reports.physicalActivity.reportTS]) : 'N/A';
        if (participantModule[fieldMapping.reports.physicalActivityReport] && participantModule[fieldMapping.reports.physicalActivityReport][fieldMapping.reports.physicalActivity.status]) {
            switch (participantModule[fieldMapping.reports.physicalActivityReport][fieldMapping.reports.physicalActivity.status]) {
                case fieldMapping.reports.unread:
                    refused = 'Unread';
                    break;
                case fieldMapping.reports.viewed:
                    refused = 'Viewed';
                    break;
                case fieldMapping.reports.declined:
                    refused = 'Declined';
                    break;
                default:
                    refused = 'N/A';
            }
        } else {
            refused = 'N/A';
        }
        extra = '<a class="link--action" target="_blank" id="downloadPhysActReport">Download Link</a>'
    } else {
        icon = ICONS.X;
        iconColor = COLORS.RED;
        status = 'Unavailable';
        date = 'N/A';
        refused = 'N/A';
        extra = '<span class="link--disabled">Download Link</span>'
    }

    let template = getTemplateRow(icon, iconColor, "Baseline", "ROI", "Phys Act", status, date, "N/A", refused, extra);
    return template
}

// Note: `refused` (used for naming consistency across this file) refers to the report viewed status, visible in the table's 'Refused' column.
export const dhq3Report = (participantData, reports) => {
    let icon, iconColor, status, date, refused, extra;

    const isSurveySubmitted = participantData[fieldMapping.dhqSurveyStatus] === fieldMapping.submitted;
    if (isSurveySubmitted) {
        icon = ICONS.CHECKMARK;
        iconColor = COLORS.GREEN;
        status = 'Available';
        refused = "Int: "
        date = participantData[fieldMapping.dhqSurveyCompletedDate] ? formatUTCDate(participantData[fieldMapping.dhqSurveyCompletedDate]) : 'N/A';
        
        // For submitted DHQ surveys, display both the internal and external report statuses.
        switch (participantData[fieldMapping.reports.dhq3.reportStatusInternal]) {
            case fieldMapping.reports.unread:
                refused += 'Unread, ';
                break;
            case fieldMapping.reports.viewed:
                refused += 'Viewed, ';
                break;
            case fieldMapping.reports.declined:
                refused += 'Declined, ';
                break;
            default:
                refused += 'Unread, ';
        }

        switch (participantData[fieldMapping.reports.dhq3.reportStatusExternal]) {
            case fieldMapping.reports.unread:
                refused += 'Ext: Unread';
                break;
            case fieldMapping.reports.viewed:
                refused += 'Ext: Viewed';
                break;
            case fieldMapping.reports.declined:
                refused += 'Ext: Declined';
                break;
            default:
                refused += 'Ext: Unread';
        }
        
        extra = '<a class="link--action" target="_blank" id="downloadDHQHEIReport">Download Link</a>'

    } else {
        icon = ICONS.X;
        iconColor = COLORS.RED;
        status = 'Unavailable';
        date = 'N/A';
        refused = 'N/A';
        extra = '<span class="link--disabled">Download Link</span>'
    }

    return getTemplateRow(icon, iconColor, "Baseline", "ROI", "HEI Report - DHQ III", status, date, "N/A", refused, extra);
}

/**
 * HELPER FUNCTIONS
 */

export const getSurveyStatus = (participant, surveyFlag) => {
    const { startDate, completeDate } = surveyFlagToDateMapping[surveyFlag] ?? {};

    switch (participant[surveyFlag]) {
        case fieldMapping.submitted:
            return {
                icon: ICONS.CHECKMARK,
                color: COLORS.GREEN,
                itemStatus: "Submitted",
                date: formatUTCDate(participant[completeDate]),
            };
        case fieldMapping.started:
            return {
                icon: ICONS.HASHTAG,
                color: COLORS.ORANGE,
                itemStatus: "Started",
                date: formatUTCDate(participant[startDate]),
            };
        case fieldMapping.notStarted:
            return {
                icon: ICONS.X,
                color: COLORS.RED,
                itemStatus: "Not Started",
                date: "N/A",
            };
        case fieldMapping.notYetEligible:
            return {
                icon: ICONS.X,
                color: COLORS.RED,
                itemStatus: "Not Yet Eligible",
                date: "N/A",
            };
        default:
            // Special case: Experience, Cancer Screening History, and Preference surveys have the 'Not Eligible' status as a fallback value.
            if ([fieldMapping.experienceSurvey, fieldMapping.cancerScreeningHistorySurveyStatus, fieldMapping.preferenceSurveyStatus].includes(surveyFlag)) {
                return {
                    icon: ICONS.X,
                    color: COLORS.RED,
                    itemStatus: "Not Eligible",
                    date: "N/A",
                };
            // Special case: DHQ survey and Diet Screener have the 'Not Yet Eligible' status as a fallback value.
            }  else if ([fieldMapping.dhqSurveyStatus, fieldMapping.dietScreenerSurveyStatus].includes(surveyFlag)) {
                return {
                    icon: ICONS.X,
                    color: COLORS.RED,
                    itemStatus: "Not Yet Eligible",
                    date: "N/A",
                };
            // Standard fallback value.
            } else {
                return {
                    icon: ICONS.X,
                    color: COLORS.RED,
                    itemStatus: "N/A",
                    date: "N/A",
                };
            }
    }
};

const kitStatusCidToString = {
  728267588: "Initialized",
  517216441: "Pending",
  332067457: "Address Undeliverable",
  849527480: "Address Printed",
  241974920: "Assigned",
  277438316: "Shipped",
  375535639: "Received",
};

const mouthwashSampleTemplate = (participantModule, itemName, path = null) => {
    const refusedMouthwashOption = participantModule[fieldMapping.refusalOptions]?.[fieldMapping.refusedMouthwash] === fieldMapping.yes;
    let displayedFields;
    const shippedKitStatusDates = getKitShippedStatusDates(participantModule);

    // Research Mouthwash is part of a full specimen collection (it uses biospecimenCollectionDetail structure like blood/urine).
    if (itemName === "Research Mouthwash") {
        const baselineCollection = participantModule[fieldMapping.biospecimenCollectionDetail]?.[fieldMapping.biospecimenBaselineCollection];
        const mouthwashCollectionType = baselineCollection?.[fieldMapping.biospecimenMouthwashCollection];

        // IF 684635302 = Yes AND 173836415.266600170.915179629 = Research (534621077), THEN green check and 'Collected' displays. Else, red x and 'Not Collected' displays.
        const isCollected = participantModule[fieldMapping.baselineMouthwashCollectedFlag] === fieldMapping.yes
            && mouthwashCollectionType === fieldMapping.biospecimenResearch;

        // Date used: 173836415.266600170.448660695 (mouthwashDateTime) in biospecimenCollectionDetail.baseline
        const collectionDate = isCollected ? formatMouthwashCollectionDate(baselineCollection?.[fieldMapping.mouthwashDateTime]) : "N/A";

        displayedFields = {
            icon: isCollected ?
                {icon: ICONS.CHECKMARK, style: COLORS.GREEN} :
                {icon: ICONS.X, style: COLORS.RED},
            status: isCollected ? "Collected" : "Not Collected",
            date: collectionDate,
            setting: isCollected ? "Research" : "N/A",
            refused: refusedMouthwashOption ? "Y" : "N",
            extra: "N/A",
        };
    }
    // Home Mouthwash (Initial, R1, R2) uses the kit tracking system (kitTrackingDetail structure)
    else {
        // Initial kits have some specific behavior vs. replacement kits
        const isInitialKit = path === fieldMapping.bioKitMouthwash;
        const homeMouthwashData = participantModule[fieldMapping.collectionDetails]?.[fieldMapping.baseline]?.[path] || {};

        const kitStatusCid = homeMouthwashData[fieldMapping.kitStatus];
        let kitStatusStr = kitStatusCidToString[kitStatusCid];

        if(homeMouthwashData[fieldMapping.kitRequestEligible] && !kitStatusCid) {
            kitStatusStr = 'Invited';
        } else if(kitStatusStr) {
            kitStatusStr = 'Kit ' + kitStatusStr;
            if (kitStatusCid === fieldMapping.kitStatusValues.shipped) {
                const shippedDate = shippedKitStatusDates?.[path];
                kitStatusStr += shippedDate ? `<br>${formatUTCDate(shippedDate)}` : '';
            }
        } else {
            kitStatusStr = 'N/A';
        }

        // IF kitType = homeMouthwash AND kitStatus = received, THEN Green check displays. Else, red x displays.
        const isCollected = homeMouthwashData[fieldMapping.kitType] === fieldMapping.kitTypeValues.homeMouthwash
            && kitStatusCid === fieldMapping.kitStatusValues.received;

        // Date from kitReceivedTime when collected
        const collectionDate = isCollected ? formatMouthwashCollectionDate(homeMouthwashData[fieldMapping.kitReceivedTime]) : "N/A";

        displayedFields = {
            icon: isCollected ?
                {icon: ICONS.CHECKMARK, style: COLORS.GREEN} :
                {icon: ICONS.X, style: COLORS.RED},
            status: path ? isCollected ? "Collected" : "Not Collected" : "Error: Path is required for home mouthwash samples",
            date: collectionDate,
            setting: isCollected ? "Home" : "N/A",
            refused: isInitialKit ? refusedMouthwashOption ? "Y" : "N" : "N/A", // Refused = Y/N for initial kit. Always N/A for R1 & R2)
            extra: kitStatusStr,
        };
    }

    return getTemplateRow(
        displayedFields.icon.icon,
        displayedFields.icon.style,
        "Baseline",
        "Sample",
        itemName,
        displayedFields.status,
        displayedFields.date,
        displayedFields.setting,
        displayedFields.refused,
        displayedFields.extra
    );
}

const checkIncentiveIssued = (participantModule) => {
    const paymentRound = participantModule[fieldMapping.paymentRound];
    if (!paymentRound) return "N/A";
    
    const baselineCollection = paymentRound[fieldMapping.biospecimenBaselineCollection];
    if (!baselineCollection) return "N/A";
    
    if (baselineCollection[fieldMapping.paymentIssued] === fieldMapping.yes) {
        return `Issued on ${formatUTCDate(baselineCollection[fieldMapping.datePaymentIssued])}`;
    } else if (baselineCollection[fieldMapping.refusedBaselinePayment] === fieldMapping.yes) {
        return `Declined on ${formatUTCDate(baselineCollection[fieldMapping.refusedBaselinePaymentDate])}`;
    }
    
    return "N/A";
}

export const biospecimenStatus = (collection, biospecimenFlag, collectionRound) => {    
    if (!collection) return "N/A";
    
    const collectionType = collection[biospecimenFlag];
    
    if (collectionType === fieldMapping.biospecimenResearch) {
        return "Research";
    } else if (collectionType === fieldMapping.biospecimenClinical) {
        return "Clinical";
    } else if (collectionType === fieldMapping.biospecimenHome) {
        return "Home";
    }
    
    return "N/A";
}

const setSampleDateTime = (collection, biospecimenFlag, researchCollectedDateTime, clinicalCollectedDateTime) => {
    if (!collection) return "N/A";

    const collectionType = collection[biospecimenFlag];

    if (collectionType === fieldMapping.biospecimenResearch) {
        return formatUTCDate(collection[researchCollectedDateTime]);
    } else if (collectionType === fieldMapping.biospecimenClinical) {
        return formatUTCDate(collection[clinicalCollectedDateTime]);
    }

    return "N/A";
}

// Note: formatUTCDate is used on all dates except for mouthwash collection dates (see Box doc linked at top of file)
const formatMouthwashCollectionDate = (isoDateTime) => {
    if (!isoDateTime) return "N/A";
    
    try {
        const [yyyy, mm, dd] = isoDateTime.split("T")[0].split("-");
        if (yyyy && mm && dd && yyyy.length === 4 && mm.length === 2 && dd.length === 2) {
            return `${mm}/${dd}/${yyyy}`;
        }

        throw new Error(`Invalid timestamp format: ${isoDateTime}`);

    } catch (error) {
        console.error("Error formatting mouthwash collection date:", error);
        return error.message;
    }
};

const getTemplateRow = (icon, color, round, category, item, status, date, setting, refused, extra, type = '') => {
    return `
        <td><i class="${icon} ${color}"></i></td>
        <td>${round}</td>
        <td>${type}</td>
        <td>${category}</td>
        <td>${item}</td>
        <td>${status}</td>
        <td>${date}</td>
        <td>${setting}</td>
        <td>${refused}</td>
        <td>${extra}</td>
    `;
}

/**
 * Get the shipped status dates for each bio kit round.
 * For each mouthwash kit round, if the kit status is 'shipped', add the shipped date to the returned object.
 * @param {Object} participant - The current participant's data object
 * @returns {Object} An object containing the shipped dates for each bio kit round
 * Ex. returned object: {
 *   bioKitMouthwash: "2024-01-01T00:00:00.000Z",
 *   bioKitMouthwashBL1: "2025-02-01T00:00:00.000Z",
 *   bioKitMouthwashBL2: "2026-03-01T00:00:00.000Z"
 * }
 */
export const getKitShippedStatusDates = (participant) => {
    const shippedDateObj = {};
    const { 
        collectionDetails, 
        baseline,
        bioKitMouthwash,
        bioKitMouthwashBL1,
        bioKitMouthwashBL2,
        kitStatus,
        kitStatusValues,
        kitShippedTime
    } = fieldMapping;

    const bioKitRounds = [
        bioKitMouthwash, 
        bioKitMouthwashBL1, 
        bioKitMouthwashBL2
    ];

    for (const round of bioKitRounds) {
        if (participant[collectionDetails]?.[baseline]?.[round]?.[kitStatus] === kitStatusValues.shipped) {
            shippedDateObj[round] = participant[collectionDetails][baseline][round][kitShippedTime];
        }
    }
    return shippedDateObj;
};
