# Implementing a New Survey with `activitiesTracking` (`studyManagerDashboard`)

Use this guide when adding a new standalone `trackingOnly` follow-up survey to the Study Manager Dashboard (SMDB), following **Abridged COVID** and **Oral & Gut Health**.

---

## 1. How It Works in SMDB

- **Participant Summary only (no Details bubbles):** Standalone follow-up surveys do **not** add status bubbles to Participant Details.
- **One row per open `A#` round:** `connectFaas` returns `participant.followups` sorted numerically (`A1`, `A2`, ..., `A10`), and `followupSummaryRows()` in `src/participantSummaryRow.js` renders each open round above `HIPAA Revoc Form` and `Data Destroy Form`.
- **Derived status (no `appSettings` needed):** SMDB checks `activitiesTracking` and `eligibilityStartAt <= Date.now()`. Missing `surveyTracking` doc = `'Not Started'` (`N/A` date); `Started` shows `surveyStartedAt`; `Submitted` shows `surveySubmittedAt`.
- **Collection & refusal isolation:** Standalone surveys respect general `refusedFutureSurveys` (`867203506`) and `refusedAllFutureActivities` (`906417725`), and never trigger `SSC`/`ABC` specimen refusal controls.

---

## 2. Files to Update

### Step 1: Add the Survey CID (`src/fieldToConceptIdMapping.js`)
Add the 9-digit survey CID under `fieldMapping.followups`:

```js
followups: {
    // ...
    myNewSurvey: 123456789,
}
```

### Step 2: Register Display Metadata (`src/participantSummaryRow.js`)
Add the survey's `activityType` and concise **Type** label (e.g., `'Abridged COVID'`) to `getFourMonthSurveyMeta(activity)`:

```js
if (type === fieldMapping.followups.myNewSurvey) {
    return { label: 'My New Survey', surveyType: fieldMapping.followups.myNewSurvey };
}
```

- `followupSummaryRows()` currently passes `'4-mo'` as the **Item** column (`surveyRow(activity, fourMonthSurvey.label, fourMonthSurvey.surveyType, '4-mo', rowClass)`). If adding a survey for a different milestone (e.g., `'1-yr'`), return `item` from that metadata helper and pass it instead of hardcoding `'4-mo'`.
- **Rendered columns:** `Round` (`A#`), `Type` (concise label), `Category` (`'Survey'`), `Item` (milestone label), `Status` / `Date` (`'Not Started'` / `'N/A'`, `'Started'` / `surveyStartedAt` UTC, or `'Submitted'` / `surveySubmittedAt` UTC), `Setting` (`'N/A'`), `Refused` (`'Y'`/`'N'`), `Extra` (`'N/A'`).

### Step 3: Retire a Legacy Survey Bubble (Only When Applicable)
If replacing an older Baseline survey bubble (such as `covidFlag`), remove it from `baseBubbleCategories` in `src/participantColumnConfig.js` **and** filter it out in `getActiveColumns()` in `src/participantCommons.js` so saved `localStorage` column selections do not keep showing the retired column.

### Step 4: Bump `serviceWorker.js` (`appVersion`)
Update `appVersion` in `serviceWorker.js` when releasing SMDB UI changes.

---

## 3. Handled Automatically (Do Not Re-implement)

- **Visibility guards for unopened rows:** `followupSummaryRows()` hides unopened future rows (`eligibilityStartAt > Date.now()`) and hides unopened rows when consent withdrawal or data destruction happened before `eligibilityStartAt` (while preserving rows that opened before withdrawal or already have `Started`/`Submitted` progress).
- **Row striping:** `followupSummaryRows()` alternates `row-color-followup-dark` and `row-color-followup-light` using the numeric round number.
- **Specimen & `firstSsc` isolation:** `isCollectionActivity()` and `getFirstSscRound()` (`src/utils.js`, `src/participantWithdrawalForm.js`, `src/participantWithdrawal.js`) ignore standalone survey rounds so `A1`/`A2` surveys never lock Baseline options or shift `firstSsc` specimen refusal checkboxes.

---

## 4. Testing & Dev/Stage QA

- **Dev/Stage QA:** In Dev and Stage, SMDB's **Update Test Data** (verification date override) and **Reset Participant** buttons immediately reconcile `activitiesTracking` rounds in Firestore via `connectFaas` (`reconcileTestParticipantFollowups`) — no need to wait for BigQuery sync or trigger the daily scheduler manually. For custom scenarios, use `node scripts/setupTestParticipant.js` in `connectFaas`.
- **Unit tests (`npm test`):** Update `tests/participantSummaryRow.spec.js` (plus `tests/participantSummary.spec.js`, `tests/participantWithdrawal.spec.js`, `tests/participantWithdrawalForm.spec.js`, or `tests/participantCommons.spec.js` if applicable) and run `npm test`.
