import { updateNavBar } from './navigationBar.js';
import { showAnimation, hideAnimation, baseAPI, getIdToken, triggerNotificationBanner } from './utils.js';
import { appState } from './stateManager.js';

const converter = new showdown.Converter({ simpleLineBreaks: true });
const emailTemplateFormats = new Set(["html", "markdown"]);
const legacyHtmlEmailTemplateCategories = new Set(["newsletter", "eNewsletter", "anniversaryNewsletter"]);
const langArray = ["english", "spanish"];
let conceptsOptionsStr = "";
let concepts = null;

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

export const getEmailTemplateFormatFromInput = () => {
  const format = document.querySelector('input[name="emailTemplateFormat"]:checked')?.value;
  return emailTemplateFormats.has(format) ? format : "markdown";
};

const getEmailTemplateFormatFromSchemaData = (schemaData = {}) => {
  if (emailTemplateFormats.has(schemaData?.emailTemplateFormat)) {
    return schemaData.emailTemplateFormat;
  }
  return legacyHtmlEmailTemplateCategories.has(schemaData?.category) ? "html" : "markdown";
};

export const editNotificationSchema = async () => {
  const notificationData = appState.getState().notification || {};
  if (!notificationData.isEditing) {
    const createSchemaRoute = "#notifications/createnotificationschema";
    location.replace(location.origin + location.pathname + createSchemaRoute);
    return;
  }

  await renderSchemaPage(notificationData.savedSchema);
};

export const createNotificationSchema = async () => {
  appState.setState({ notification: { } });
  await renderSchemaPage();
};

const renderSchemaPage = async (schemaData = null) => {
  updateNavBar('notifications');

  if (!concepts) {
    concepts = await getConcepts();
    if (concepts) {
      for (const key in concepts) {
        conceptsOptionsStr += `<option value="${concepts[key]}">${key}</option>`;
      }
    }
  }

  const isEditing = appState.getState().notification?.isEditing;
  const titleStr = isEditing ? "Edit Notification Schema" : "Create Notification Schema";

  mainContent.innerHTML = `
    <div class="container-fluid">
        <div id="root root-margin"> 
            <div id="alert_placeholder"></div>
            <br />
            <span> <h4 style="text-align: center;" id="getCurrentTitle">${titleStr}</h4> </span>
            <form method="post" class="mt-3" id="configForm">
                ${getSchemaHtmlStr(schemaData)}
                <div class="mt-4 mb-4 d-flex justify-content-center">
                    <button type="submit" title="Save schema as complete. Notifications triggered" class="btn btn-primary" id="updateId">
                        Save Changes
                    </button>
                    <button type="submit" title="Save schema as a draft. Notifications NOT triggered" class="btn btn-outline-secondary ms-2" id="saveSchemaAsDraft" data-draft="true">
                        Save as Draft
                    </button>
                    <button type="button" class="btn btn-danger ms-2" id="exitForm">Exit Without Saving</button>
                </div>
                ${schemaData?.id ? getDryRunHtlmStr() : ""}
            </form>
        </div>
    </div>`;
  
  handleEmailPreview();
  handleSMSCharacterCount();
  handleLangSelection("email", schemaData);
  handleLangSelection("sms", schemaData);
  handleDeleteExistingConditions();
  handleAddCondition();
  handleRecipientQueryMode();
  handleNotficationDivs(schemaData);
  handleFormSubmit();
  handleExitForm();
  handleDryRun();
};

const getDryRunHtlmStr = () => `
  <hr style="border: solid gray 1px"/>
  <div class="row mb-3 align-items-center">
      <div class="col-md-3">
          <button type="button" class="btn btn-secondary" id="dryRunBtn" title="Test notification schemas scheduled at 3pm or 8pm">Dry Run</button>
      </div>
      <textarea class="col-md-8" id="dryRunResult" cols="30" rows="5" style="font-family: monospace, Courier New"></textarea>
  </div>`;

export const getSchemaHtmlStr = (schemaData = null, isReadOnly = false) => {
  const readonlyCheck = isReadOnly ? "disabled" : "";
  const usesRawSql = Boolean(schemaData?.rawSql);
  const emailTemplateFormat = getEmailTemplateFormatFromSchemaData(schemaData);
  let conditionHtmlStrAll = "";
  let index = 0;

  if (schemaData?.conditions) {
    const conditions = JSON.parse(schemaData.conditions);
    for (const condition of conditions) {
      if (Array.isArray(condition) && condition.length === 3) {
        conditionHtmlStrAll += getConditionHtmlStr(index, isReadOnly, condition);
        index++;
      } else if (typeof condition === "string") {
        conditionHtmlStrAll += getSQLConditionHtmlStr(index, isReadOnly, condition);
        index++;
      }
    }
  } else {
    conditionHtmlStrAll = getConditionHtmlStr(index, isReadOnly);
  }

  return `
    <div class="row mb-3">
        <label class="col-form-label col-md-3" for="attempt">Attempt</label>
        <input autocomplete="off" required class="col-md-8" type="text" id="attempt" placeholder="eg. 1st contact" ${schemaData?.attempt? `value="${schemaData.attempt}"`: "" } ${readonlyCheck}>
    </div>
    
    <div class="row mb-3">
        <label class="col-form-label col-md-3" for="description">Description</label>
        <textarea class="col-md-8" required id="description" cols="30" rows="3" ${readonlyCheck}>${schemaData?.description ?? ""}</textarea>
    </div>
    
    <div class="row mb-3">
        <label class="col-form-label col-md-3" for="category">Category</label>
        <input autocomplete="off" required class="col-md-8" type="text" id="category" placeholder="eg. consented" ${schemaData?.category? `value="${schemaData.category}"`: ""} ${readonlyCheck}>
    </div>

    <div class="row">
        <label class="col-form-label col-md-3" for="condition-key">Schedule at (EST)</label>
        <div class="col-md-1 form-check">
            <input class="form-check-input" type="radio" value="15:00" ${schemaData?.scheduleAt !== "20:00" ? "checked" : ""} ${readonlyCheck} name="scheduleAt" id="scheduleAt1">
            <label class="form-check-label" for="scheduleAt1">
                3:00 PM
            </label>
        </div>
        <div class="col-md-1 form-check">
            <input class="form-check-input" type="radio" value="20:00" ${schemaData?.scheduleAt === "20:00" ? "checked" : ""} ${readonlyCheck} name="scheduleAt" id="scheduleAt2">
            <label class="form-check-label" for="scheduleAt2">
                8:00 PM
            </label>
        </div>
    </div>

    <div class="d-flex align-items-center mb-3">
        <label class="col-form-label col-md-3">Notification Type</label>
        <input type="checkbox" name="notification-checkbox" data-target-type="email" id="emailCheckBox" ${schemaData?.notificationType?.includes("email")? "checked": ""} ${readonlyCheck} style="height: 25px;">&nbsp;
        <label class="me-3" for="emailCheckBox">Email</label>
        <input type="checkbox" name="notification-checkbox" data-target-type="sms" id="smsCheckBox" ${schemaData?.notificationType?.includes("sms")? "checked": ""} ${readonlyCheck} style="height: 25px;">&nbsp;
        <label class="me-3" for="smsCheckBox">SMS</label>
        <input type="checkbox" disabled name="notification-checkbox" data-type="push" id="pushNotificationCheckBox" ${schemaData?.notificationType?.includes("push")? "checked": ""} style="height: 25px;">&nbsp;<label for="pushNotificationCheckBox">Push Notification</label>
    </div>

    <div id="emailDiv">${schemaData?.email ? getEmailDivHtml(schemaData.email, emailTemplateFormat, isReadOnly, true) : "" }</div>
    <div id="smsDiv">${schemaData?.sms ? getSmsDivHtml(schemaData.sms, isReadOnly, true) : "" }</div>
    <div id="pushDiv">${schemaData?.push?.subject ? getPushDivHtml(schemaData) : "" }</div>
    <div class="row mb-3">
        <label class="col-form-label col-md-3">Recipient selection</label>
        <div class="col-md-1 form-check">
            <input class="form-check-input" type="radio" name="recipientQueryMode" id="conditionsQueryMode" value="conditions" ${usesRawSql ? "" : "checked"} ${readonlyCheck}>
            <label class="form-check-label" for="conditionsQueryMode">Conditions</label>
        </div>
        <div class="col-md-2 form-check">
            <input class="form-check-input" type="radio" name="recipientQueryMode" id="rawSqlQueryMode" value="rawSql" ${usesRawSql ? "checked" : ""} ${readonlyCheck}>
            <label class="form-check-label" for="rawSqlQueryMode">Full SQL Query</label>
        </div>
    </div>
    <div id="conditionsQuerySection" class="${usesRawSql ? "d-none" : ""}">
        <div id="conditionsDiv" data-current-index="${index}">
            ${conditionHtmlStrAll}
        </div>
        <div class="mb-3">
            <button type="button" class="btn btn-outline-primary" id="addOneCondition" ${readonlyCheck}>Add Condition</button>
            <button type="button" class="btn btn-outline-secondary" id="addSqlCondition" ${readonlyCheck}>Add SQL Condition(s)</button>
        </div>
    </div>
    <div id="rawSqlQuerySection" class="${usesRawSql ? "" : "d-none"}">
        <div class="row mb-3">
            <label class="col-form-label col-md-3" for="rawSqlQuery">SQL query</label>
            <div class="col-md-8 p-0">
                <textarea class="form-control font-monospace" id="rawSqlQuery" rows="10" placeholder="SELECT p.token, p.Connect_ID, ... FROM Connect.participants p ..." ${readonlyCheck}>${escapeHtml(schemaData?.rawSql ?? "")}</textarea>
                <div class="form-text">This full SQL query is used to select notification recipients. Return <code>token</code>, <code>Connect_ID</code>, and concept-ID aliases for email (869588347), phone (388711124), can text (646873644), preferred language (255077064), first name (399159511), preferred name (153211406), sign-in mechanism (995036844), authentication phone (348474836), and authentication email (421823980).</div>
            </div>
        </div>
    </div>
    
    <div id="participantFieldsSection" class="${usesRawSql ? "d-none" : ""}">
    <div class="row mb-3">
        <label class="col-form-label col-md-3">Email Field Concept</label>
        <div class="email-concept col-md-8 p-0">
            <input id="emailConceptId" required list="dataListEmailConcept" class="form-control" ${schemaData?.emailField ? `value="${schemaData.emailField}"`: ""} ${readonlyCheck}>
            <datalist id="dataListEmailConcept">
                ${conceptsOptionsStr}
            </datalist>
        </div>
    </div>
    
    <div class="row mb-3">
        <label class="col-form-label col-md-3">Phone No. Concept</label>
        <div class="phone-concept col-md-8 p-0">
            <input id="phoneConceptId" required list="dataListPhoneConcept" class="form-control" ${schemaData?.phoneField ? `value="${schemaData.phoneField}"`: ""} ${readonlyCheck}>
            <datalist id="dataListPhoneConcept">
                ${conceptsOptionsStr}
            </datalist>
        </div>
    </div>

    <div class="row mb-3">
        <label class="col-form-label col-md-3">First Name Concept</label>
        <div class="first-name-concept col-md-8 p-0">
            <input id="firstNameConceptId" required list="dataListFirstNameConcept" class="form-control" ${schemaData?.firstNameField ? `value="${schemaData.firstNameField}"`: ""} ${readonlyCheck}>
            <datalist id="dataListFirstNameConcept">
                ${conceptsOptionsStr}
            </datalist>
        </div>
    </div>

    <div class="row mb-3">
        <label class="col-form-label col-md-3">Preferred Name Concept</label>
        <div class="preferred-name-concept col-md-8 p-0">
            <input id="preferredNameConceptId" required list="dataListPreferredNameConcept" class="form-control" ${schemaData?.preferredNameField ? `value="${schemaData.preferredNameField}"`: ""} ${readonlyCheck}>
            <datalist id="dataListPreferredNameConcept">
                ${conceptsOptionsStr}
            </datalist>
        </div>
    </div>

    <div class="row mb-3">
        <label class="col-form-label col-md-3" for="primaryFieldConceptId">Primary Field</label>
        <div class="primary-field col-md-8 p-0">
            <input id="primaryFieldConceptId" required list="dataListPrimaryField" class="form-control" ${schemaData?.primaryField ? `value="${schemaData.primaryField}"`: ""} ${readonlyCheck}>
            <datalist id="dataListPrimaryField">
                ${conceptsOptionsStr}
            </datalist>
        </div>
    </div>
    
    <div class="row mb-3">
        <label class="col-form-label col-md-3" for="startDays">Start Time</label>
        <input class="col-md-2 me-2" id="startDays" title="days" type="number" min="0" ${schemaData?.time?.start ? `value="${schemaData.time.start.day ?? 0}"` : `value="0"`} ${readonlyCheck}>
        <input class="col-md-2 me-2" id="startHours" title="hours" type="number" min="0" max="23"  ${schemaData?.time?.start ? `value="${schemaData.time.start.hour ?? 0}"` : `value="0"`} ${readonlyCheck}>
        <input class="col-md-2" id="startMinutes" title="minutes" type="number" min="0" max="59"  ${schemaData?.time?.start ? `value="${schemaData.time.start.minute ?? 0}"` : `value="0"`} ${readonlyCheck}>
    </div>
        <div class="row mb-3">
        <label class="col-form-label col-md-3" for="stopDays">Stop Time</label>
        <input class="col-md-2 me-2" id="stopDays" title="days" type="number" min="1" ${schemaData?.time?.stop ? `value="${schemaData.time.stop.day ?? 2}"` : `value="2"`} ${readonlyCheck}>
        <input class="col-md-2 me-2" id="stopHours" title="hours" type="number" min="0" max="23"  ${schemaData?.time?.stop ? `value="${schemaData.time.stop.hour ?? 0}"` : `value="0"`} ${readonlyCheck}>
        <input class="col-md-2" id="stopMinutes" title="minutes" type="number" min="0" max="59" ${schemaData?.time?.stop ? `value="${schemaData.time.stop.minute ?? 0}"` : `value="0"`} ${readonlyCheck}>
    </div>
    </div>`;
};

const handleFormSubmit = () => {
  const form = document.getElementById("configForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let schema = {};
    schema.id = appState.getState().notification?.savedSchema?.id ?? "";
    const hasSchemaId = schema.id.length > 0;
    schema.isDraft = e.submitter.dataset.draft === "true";
    schema["attempt"] = document.getElementById("attempt").value.trim();
    schema["description"] = document.getElementById("description").value.trim();
    schema["category"] = document.getElementById("category").value.trim();
    schema["emailTemplateFormat"] = getEmailTemplateFormatFromInput();
    schema["notificationType"] = Array.from(document.getElementsByName("notification-checkbox"))
      .filter((checkbox) => checkbox.checked)
      .map((checkbox) => checkbox.dataset.targetType);
    if (schema["notificationType"].length === 0) { 
      triggerNotificationBanner("Please select at least one notification type!", "danger");
      return;
    }

    schema["scheduleAt"] = Array.from(document.getElementsByName("scheduleAt")).filter((dt) => dt.checked)[0].value;
    schema["sendType"] = "scheduled";
    const recipientQueryMode = document.querySelector("input[name=recipientQueryMode]:checked")?.value;
    if (recipientQueryMode !== "rawSql") {
      schema["emailField"] = document.getElementById("emailConceptId").value;
      schema["phoneField"] = document.getElementById("phoneConceptId").value;
      schema["firstNameField"] = document.getElementById("firstNameConceptId").value;
      const preferredNameValue = document.getElementById("preferredNameConceptId").value;
      if (preferredNameValue) {
        schema["preferredNameField"] = preferredNameValue;
      }

      schema["primaryField"] = document.getElementById("primaryFieldConceptId").value;
      schema["time"] = {
        start: {
          day: parseInt(document.getElementById("startDays").value),
          hour: parseInt(document.getElementById("startHours").value),
          minute: parseInt(document.getElementById("startMinutes").value),
        },
        stop: {
          day: parseInt(document.getElementById("stopDays").value),
          hour: parseInt(document.getElementById("stopHours").value),
          minute: parseInt(document.getElementById("stopMinutes").value),
        },
      };
    }

    const emailInputDivList = document.querySelectorAll("#emailDiv div[data-email-lang]");
    if (emailInputDivList.length > 0) {
      schema["email"] = {};
      for (const emailInputDiv of emailInputDivList) {
        const lang = emailInputDiv.dataset.emailLang;
        const emailSubjectInput = emailInputDiv.querySelector(`#${lang}EmailSubject`);
        const emailBodyInput = emailInputDiv.querySelector(`#${lang}EmailBody`);
        if (!emailSubjectInput.value.trim()) {
          triggerNotificationBanner(`${getStringWithCap(lang)} email subject cannot be empty.`, "warning");
          emailSubjectInput.focus();
          return;
        }
        if (!emailBodyInput.value.trim()) {
          triggerNotificationBanner(`${getStringWithCap(lang)} email body cannot be empty.`, "warning");
          emailBodyInput.focus();
          return;
        }
        schema["email"][lang] = {};
        schema["email"][lang]["subject"] = emailSubjectInput.value.trim();
        schema["email"][lang]["body"] = emailBodyInput.value;
      }
    }

    const smsInputDivList = document.querySelectorAll("#smsDiv div[data-sms-lang]");
    if (smsInputDivList.length > 0) {
      schema["sms"] = {};
      for (const smsInputDiv of smsInputDivList) {
        const lang = smsInputDiv.dataset.smsLang;
        const smsBodyInput = smsInputDiv.querySelector(`#${lang}SmsBody`);
        if (!smsBodyInput.value.trim()) {
          triggerNotificationBanner(`${getStringWithCap(lang)} SMS body cannot be empty.`, "warning");
          smsBodyInput.focus();
          return;
        }
        schema["sms"][lang] = {};
        schema["sms"][lang]["body"] = smsBodyInput.value.trim();
      }
    }

    const pushSubjectEle = document.getElementById("pushSubject");
    if (pushSubjectEle) {
      schema["push"] = { subject: pushSubjectEle.value, body: document.getElementById("pushBody").value };
    }

    if (recipientQueryMode === "rawSql") {
      const rawSql = document.getElementById("rawSqlQuery").value.trim();
      if (!rawSql) {
        triggerNotificationBanner("SQL query cannot be empty.", "warning");
        return;
      }
      schema.rawSql = rawSql;
    } else {
      const conditionArray = [];
      const conditionRowArray = Array.from(document.querySelectorAll("#conditionsDiv div[data-condition-idx]"));
      for (const conditionRow of conditionRowArray) {
        if (conditionRow.dataset.conditionType === "sql") {
          const sqlCondition = conditionRow.querySelector("textarea").value.trim();
          if (sqlCondition.length > 0) conditionArray.push(sqlCondition);
          continue;
        }

        const conditionKey = conditionRow.querySelector("input[name=condition-key]").value.trim().split(/\s+/)[0];
        const conditionOperator = conditionRow.querySelector("select[name=condition-operator]").value.trim().split(/\s+/)[0];
        const conditionValueType = conditionRow.querySelector("select[name=value-type]").value.trim().split(/\s+/)[0];
        const conditionValue = conditionRow.querySelector("input[name=condition-value]").value.trim().split(/\s+/)[0];
        if (conditionValueType === "string") {
          conditionArray.push([conditionKey, conditionOperator, conditionValue]);
        } else if (conditionValueType === "number") {
          conditionArray.push([conditionKey, conditionOperator, parseInt(conditionValue)]);
        }
      }
      schema.conditions = JSON.stringify(conditionArray);
    }

    const currSchemaId = await storeNotificationSchema(schema);
    if (!hasSchemaId && currSchemaId.length > 0) {
      const form = document.getElementById("configForm");
      const wrapperDiv = document.createElement("div");
      wrapperDiv.innerHTML = getDryRunHtlmStr();
      form && form.append(...wrapperDiv.children);
      handleDryRun();
    }
  });
};

const handleAddCondition = () => {
  const conditionDiv = document.getElementById("conditionsDiv");
  const idAndCallbacks = [
    ["addOneCondition", getConditionHtmlStr],
    ["addSqlCondition", getSQLConditionHtmlStr],
  ];

  for (const [btnId, getHtmlStr] of idAndCallbacks) {
    const btn = document.getElementById(btnId);
    if (!btn || btn.hasClickListener) continue;

    btn.addEventListener("click", () => {
      const index = parseInt(conditionDiv.dataset.currentIndex) + 1;
      const wrapperDiv = document.createElement("div");
      wrapperDiv.innerHTML = getHtmlStr(index);
      conditionDiv.appendChild(wrapperDiv.firstElementChild);
      conditionDiv.querySelector(`button[data-btn-idx="${index}"]`).addEventListener("click", handleDeleteCondition);
      conditionDiv.dataset.currentIndex = index;
      btn.hasClickListener = true;
    });
  }
};

const handleRecipientQueryMode = () => {
  const conditionSection = document.getElementById("conditionsQuerySection");
  const rawSqlSection = document.getElementById("rawSqlQuerySection");
  const participantFieldsSection = document.getElementById("participantFieldsSection");
  const rawSqlInput = document.getElementById("rawSqlQuery");
  const modeInputs = document.querySelectorAll("input[name=recipientQueryMode]");
  if (!conditionSection || !rawSqlSection || !participantFieldsSection || !rawSqlInput || modeInputs.length === 0) return;
  const isReadOnly = modeInputs[0].disabled;

  const updateMode = () => {
    const usesRawSql = document.querySelector("input[name=recipientQueryMode]:checked")?.value === "rawSql";
    conditionSection.classList.toggle("d-none", usesRawSql);
    rawSqlSection.classList.toggle("d-none", !usesRawSql);
    participantFieldsSection.classList.toggle("d-none", usesRawSql);
    rawSqlInput.required = usesRawSql;
    rawSqlInput.disabled = !usesRawSql || isReadOnly;
    conditionSection.querySelectorAll("input, select, textarea, button").forEach((element) => {
      element.disabled = usesRawSql || isReadOnly;
    });
    participantFieldsSection.querySelectorAll("input, select, textarea, button").forEach((element) => {
      element.disabled = usesRawSql || isReadOnly;
    });
  };

  modeInputs.forEach((modeInput) => modeInput.addEventListener("change", updateMode));
  updateMode();
};

const handleDeleteExistingConditions = () => {
  const btns = document.querySelectorAll("#conditionsDiv button[data-btn-idx]");
  btns.forEach((btn) => {
    if (!btn.hasClickListener) {
      btn.addEventListener("click", handleDeleteCondition);
      btn.hasClickListener = true;
    }
  });
};

const getConditionHtmlStr = (index = 0, isReadOnly = false, condition = []) => {
  const readonlyCheck = isReadOnly ? "disabled" : "";
  const [conditionKey = null, conditionOperator = null, conditionValue = null] = condition;
  return `
    <div class="row mb-3" data-condition-idx="${index}" data-condition-type="simple">
        <label class="col-form-label col-md-3">Condition</label>
        <div class="col-md-2 me-2 p-0">
          <input required list="dataListConditionKey${index}" class="form-control" name="condition-key" ${conditionKey ? `value="${conditionKey}"` : ""} ${readonlyCheck}>
          <datalist id="dataListConditionKey${index}">
              ${conceptsOptionsStr}
          </datalist>
        </div>
        <div class="col-md-2 me-2 p-0">
          <select name="condition-operator" class="form-select" ${readonlyCheck}>
              <option value="equals" ${conditionOperator === "equals" ? "selected" : ""}>equals</option>
              <option value="notequals" ${conditionOperator === "notequals" ? "selected" : ""}>notequals</option>
              <option value="greater" ${conditionOperator === "greater" ? "selected" : ""}>greater</option>
              <option value="greaterequals" ${conditionOperator === "greaterequals" ? "selected" : ""}>greaterequals</option>
              <option value="less" ${conditionOperator === "less" ? "selected" : ""}>less</option>
              <option value="lessequals" ${conditionOperator === "lessequals" ? "selected" : ""}>lessequals</option>
          </select>
        </div>
        <div class="col-md-1 me-2 p-0">
          <select name="value-type" class="form-select" ${readonlyCheck}>
              <option value="number" ${typeof conditionValue === "number" ? "selected" : ""}>number</option>
              <option value="string" ${typeof conditionValue === "string" ? "selected" : ""}>string</option>
          </select>
        </div>
        <div class="condition-value col-md-2 me-2 p-0">
          <input required  list="dataListConditionValue${index}" class="form-control" name="condition-value" ${conditionValue ? `value="${conditionValue}"` : ""} ${readonlyCheck}>
          <datalist id="dataListConditionValue${index}">
              ${conceptsOptionsStr}
          </datalist>
        </div>
        <button type ="button" data-btn-idx="${index}" ${readonlyCheck} class="btn btn-warning ms-1 col-md-1" title="Delete condition in this row">Delete</button>
    </div>`;
};

const getSQLConditionHtmlStr = (index = 0, isReadOnly = false, conditionStr = "") => {
  const readonlyCheck = isReadOnly ? "disabled" : "";
  return `
    <div class="row mb-3" data-condition-idx="${index}" data-condition-type="sql">
        <label class="col-form-label col-md-3">SQL Conditions</label>
        <div class="col-md-7 me-2 p-0">
          <textarea required class="form-control" rows="2" placeholder='d_685002411.d_867203506=104430631 AND (d_827220437=531629870 OR d_827220437=548392715) AND d_914594314>"2024-01-01" AND d_914594314<"2024-09-10T20:05:16.490Z"' ${readonlyCheck}>${conditionStr}</textarea>
        </div>
        <button type ="button" data-btn-idx="${index}" ${readonlyCheck} class="btn btn-warning ms-4 col-md-1" title="Delete SQL conditions in this row">Delete</button>
    </div>`;
};

const handleDeleteCondition = (event) => {
  event.target.parentElement.remove();
};

const getConcepts = async () => {
  if (concepts) return concepts;

  try {
    const response = await fetch("https://raw.githubusercontent.com/episphere/conceptGithubActions/master/jsons/varToConcept.json");
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error("Error in fetching concepts.", error);
    return null;
  }
}; 


const getEmailInputHtmlStr = (lang, emailLangData, isReadOnly) => {
  const langStrWithCap = getStringWithCap(lang);
  const readonlyCheck = isReadOnly ? "disabled" : "";

  return `
    <div data-email-lang="${lang}">
        <div class="row">
            <label class="col-form-label col-md-3" for="${lang}EmailSubject">${langStrWithCap} Subject</label>
            <input autocomplete="off" required class="col-md-8" type="text" id="${lang}EmailSubject" placeholder="${langStrWithCap} Email Subject" ${emailLangData?.subject ? `value="${emailLangData.subject}"`: ""} ${readonlyCheck}>
        </div>
        <div class="row" data-email-body="${lang}">
            <label class="col-form-label col-md-3" for="${lang}EmailBody">${langStrWithCap} Body</label>
            <textarea required rows="5" class="col-md-4"  id="${lang}EmailBody" placeholder="${langStrWithCap} Email Content" ${readonlyCheck}>${emailLangData?.body ?? ""}</textarea>
            <div class="col-md-4" id="${lang}EmailBodyPreview"></div>
        </div>
    </div>`;
};

const getEmailDivHtml = (emailData = null, templateFormat = "markdown", isReadOnly = false, isInitialRun = false) => {
  if (isInitialRun && !emailData) return "";
  if (!emailData) emailData = { english: {} };

  const readonlyCheck = isReadOnly ? "disabled" : "";
  const emailTemplateFormat = emailTemplateFormats.has(templateFormat) ? templateFormat : "markdown";
  return `
    <div class="row">
        <div class="col" data-input-type="email">
            <div class="d-flex align-items-center">
                <h5 class="col-md-3 mb-0">Email</h5>
                ${langArray
                  .map(
                    (lang) =>
                      `<input type="checkbox" data-type="email" data-lang="${lang}" id="${lang}CheckBox" ${ lang === "english" ? "checked disabled" :
                        emailData[lang] ? "checked" : ""
                      } ${readonlyCheck} style="height: 25px;">&nbsp;
                      <label class="me-3" for="${lang}CheckBox">${getStringWithCap(lang)}</label>`
                  )
                  .join("")}
            </div>
            <div class="row mb-3">
                <label class="col-form-label col-md-3">Email Template Type</label>
                <div class="col-md-8 p-0">
                    <div class="d-flex gap-4">
                        <div class="form-check" title="Markdown is converted to HTML when sent.">
                            <input class="form-check-input" type="radio" name="emailTemplateFormat" id="emailTemplateFormatMarkdown" value="markdown" ${emailTemplateFormat === "markdown" ? "checked" : ""} ${readonlyCheck}>
                            <label class="form-check-label" for="emailTemplateFormatMarkdown">Markdown</label>
                        </div>
                        <div class="form-check" title="HTML is sent without conversion.">
                            <input class="form-check-input" type="radio" name="emailTemplateFormat" id="emailTemplateFormatHtml" value="html" ${emailTemplateFormat === "html" ? "checked" : ""} ${readonlyCheck}>
                            <label class="form-check-label" for="emailTemplateFormatHtml">HTML</label>
                        </div>
                    </div>
                </div>
            </div>
            ${langArray
              .filter((lang) => emailData[lang])
              .map((lang) => getEmailInputHtmlStr(lang, emailData[lang], isReadOnly))
              .join("")}

        </div>
    </div>`;
};

const getSmsInputHtmlStr = (lang, smsLangData, isReadOnly) => {
  const langStrWithCap = getStringWithCap(lang);
  return `
    <div data-sms-lang="${lang}">
        <div class="row">
            <label class="col-form-label col-md-3" for="${lang}SmsBody">${langStrWithCap} Body (<small id="${lang}CharacterCount">${smsLangData?.body?.length ?? 0} characters</small>)</label>
            <textarea required rows="2" class="col-md-8" id="${lang}SmsBody" placeholder="${langStrWithCap} SMS Content" ${isReadOnly ? "disabled": ""}>${smsLangData?.body ?? ""}</textarea>
        </div>
    </div>`;
};

const getSmsDivHtml = (smsData = null, isReadOnly = false, isInitialRun = false) => {
  if (isInitialRun && !smsData) return "";
  if (!smsData) smsData = { english: {} };

  const readonlyCheck = isReadOnly ? "disabled" : "";
  return `
    <div class="row">
        <div class="col" data-input-type="sms">
            <div class="d-flex align-items-center">
                <h5 class="col-md-3 mb-0">SMS</h5>
                ${langArray
                  .map(
                    (lang) =>
                      `<input type="checkbox" data-type="sms" data-lang="${lang}" id="${lang}SmsCheckBox" ${lang === "english" ? "checked disabled" :
                        smsData[lang] ? "checked" : ""
                      } ${readonlyCheck} style="height: 25px;">&nbsp;
                      <label class="me-3" for="${lang}SmsCheckBox">${getStringWithCap(lang)}</label>`
                  )
                  .join("")}

            </div>
            ${langArray
              .filter((lang) => smsData[lang])
              .map((lang) => getSmsInputHtmlStr(lang, smsData[lang], isReadOnly))
              .join("")}
        </div>
    </div>`;
};

const getPushDivHtml = (schemaData = null) => {
  return `
    <div class="row">
        <div class="col">
            <h5>Push notification</h5>
            <div class="row">
                <label class="col-form-label col-md-3" for="pushSubject">Subject</label>
                <input autocomplete="off" required class="col-md-8" type="text" id="pushSubject" placeholder="Push notification subject" ${schemaData?.push?.subject ? `value="${schemaData.push.subject}"`: ""}>
            </div>
            <div class="row">
                <label class="col-form-label col-md-3" for="pushBody">Body</label>
                <textarea rows="2" class="col-md-8" id="pushBody" placeholder="Push notification body">${schemaData?.push?.body ?? ""}</textarea>
            </div>
        </div>
    </div>`;
};

const handleNotficationDivs = (schemaData) => {
  const emailCheckbox = document.getElementById("emailCheckBox");
  let emailTemplateFormat = getEmailTemplateFormatFromSchemaData(schemaData);
  emailCheckbox.addEventListener("click", () => {
    if (emailCheckbox.checked === true) {
      document.getElementById("emailDiv").innerHTML = getEmailDivHtml(schemaData?.email, emailTemplateFormat);
      handleLangSelection("email", schemaData);
      handleEmailPreview();
    } else {
      emailTemplateFormat = getEmailTemplateFormatFromInput();
      document.getElementById("emailDiv").innerHTML = "";
    }
  });

  const smsCheckbox = document.getElementById("smsCheckBox");
  smsCheckbox.addEventListener("click", () => {
    if (smsCheckbox.checked === true) {
      document.getElementById("smsDiv").innerHTML = getSmsDivHtml(schemaData?.sms);
      handleLangSelection("sms", schemaData);
      handleSMSCharacterCount();
    } else {
      document.getElementById("smsDiv").innerHTML = "";
    }
  });

  // Todo: remove push notification checkbox and event listener, since push notification isn't implemented.
  const pushCheckbox = document.getElementById("pushNotificationCheckBox");
  pushCheckbox.addEventListener("click", () => {
    if (pushCheckbox.checked === true) {
      document.getElementById("pushDiv").innerHTML = getPushDivHtml(schemaData);
    } else {
      document.getElementById("pushDiv").innerHTML = "";
    }
  });
};

const handleSMSCharacterCount = (smsInputDivList = null) => {
  if (!smsInputDivList) {
    smsInputDivList = document.querySelectorAll("#smsDiv div[data-sms-lang]");
    if (smsInputDivList.length === 0) return;
  }

  for (const smsInputDiv of smsInputDivList) {
    const smsBodyEle = smsInputDiv.querySelector("textarea");
    const characterCountEle = smsInputDiv.querySelector("small");
    if (!smsBodyEle || !characterCountEle || smsBodyEle.hasInputListener) continue;

    smsBodyEle.addEventListener("input", () => {
      characterCountEle.innerText = `${smsBodyEle.value.length} characters`;
    });
    smsBodyEle.hasInputListener = true;
  }
};

export const handleEmailPreview = (emailDivList = null) => {
  if (!emailDivList) {
    emailDivList = document.querySelectorAll("#emailDiv div[data-email-lang]");
    if (emailDivList.length === 0) return;
  }

  for (const emailInputDiv of emailDivList) {
    const emailBodyDiv = emailInputDiv.querySelector("div[data-email-body]");
    const lang = emailBodyDiv.dataset.emailBody;
    const emailBody = emailBodyDiv.querySelector("textarea");
    const emailPreview = emailBodyDiv.querySelector(`#${lang}EmailBodyPreview`);
    if (!emailBody || !emailPreview || emailBody.hasMouseEnterListener) continue;

    emailBody.addEventListener("mouseenter", () => {
      const templateFormat = getEmailTemplateFormatFromInput();
      const previewHtml = templateFormat === "markdown" ?
        converter.makeHtml(emailBody.value):
        emailBody.value;
      emailPreview.innerHTML = DOMPurify.sanitize(previewHtml);
    });
    emailBody.hasMouseEnterListener = true;
  }
};

const handleLangSelection = (notificationType, shemaData = null) => {
  const checkboxes = document.querySelectorAll(`input[type=checkbox][data-type=${notificationType}]`);
  if (checkboxes.length === 0) return;

  for (const checkbox of checkboxes) {
    if (checkbox.hasClickListener) continue;

    checkbox.addEventListener("click", () => {
      const lang = checkbox.dataset.lang;
      const currDiv = document.querySelector(`div[data-${notificationType}-lang=${lang}]`);

      if (!checkbox.checked) {
        currDiv && currDiv.remove();
      } else {
        const wrapperDiv = document.createElement("div");
        if (notificationType === "email") {
          wrapperDiv.innerHTML = getEmailInputHtmlStr(lang, shemaData?.email?.[lang]);
          handleEmailPreview([wrapperDiv]);
        } else if (notificationType === "sms") {
          wrapperDiv.innerHTML = getSmsInputHtmlStr(lang, shemaData?.sms?.[lang]);
          handleSMSCharacterCount([wrapperDiv]);
        }

        if (!currDiv) {
          const parentDiv = document.querySelector(`div[data-input-type=${notificationType}]`);
          parentDiv.append(wrapperDiv.firstElementChild);
        } else {
          currDiv.replaceWith(wrapperDiv.firstElementChild);
        }
      }

    });

    checkbox.hasClickListener = true;
  }
};

const storeNotificationSchema = async (schema) => {
  showAnimation();
  const idToken = await getIdToken();
  const schemaPayload = { data: schema };

  const response = await fetch(`${baseAPI}/dashboard?api=storeNotificationSchema`, {
    method: "POST",
    body: JSON.stringify(schemaPayload),
    headers: {
      Authorization: "Bearer " + idToken,
      "Content-Type": "application/json",
    },
  });
  hideAnimation();
  const res = await response.json();
  if (res.code === 200 && res.data?.length > 0) {
    schema.id = res.data[0].schemaId;
    appState.setState((state) => ({
      notification: { savedSchema: schema, isEditing: state.notification?.isEditing ?? false },
    }));
    triggerNotificationBanner(`Notfication Schema Saved as ${schema.isDraft ? "Draft" : "Complete"}.`, "success");
    return res.data[0].schemaId;
  }

  triggerNotificationBanner("Error in saving notification schema!", "danger");
  return "";
};

const handleExitForm = () => {
  const exitBtn = document.getElementById("exitForm");
  exitBtn.addEventListener("click", () => {
    const loadDetailsPage = "#notifications/retrievenotificationschema";
    location.replace(window.location.origin + window.location.pathname + loadDetailsPage);
  });
};

const handleDryRun = () => {
  const resultEle = document.getElementById("dryRunResult");
  const dryRunBtn = document.getElementById("dryRunBtn");
  if (!dryRunBtn || dryRunBtn.hasClickListener) return;

  dryRunBtn.addEventListener("click", async () => {
    showAnimation();
    const schemaId = appState.getState().notification.savedSchema.id;
    const idToken = await getIdToken();
    const res = await fetch(`${baseAPI}/dashboard?api=dryRunNotificationSchema&schemaId=${schemaId}`, {
      method: "GET",
      headers: {
        Authorization: "Bearer " + idToken,
      },
    });

    const resJson = await res.json();
    const dataObj = resJson.data;
    let strArray = [];
    ["email", "sms"].forEach((key) => {
      langArray.forEach((lang) => {
        strArray.push(`${getStringWithCap(lang)} ${key} count:`.padEnd(30, " ") +  `${dataObj?.[key]?.[lang] ?? 0}`);
      });
    });

    let dryRunSummary = strArray.join("\n") + "\n";
    if (resJson.code === 200) {
      dryRunSummary += "Everything looks good!";
    } else {
      dryRunSummary = `Error occurred during dry run:\n${resJson.message}`;
    }

    resultEle.textContent = dryRunSummary;
    hideAnimation();
  });

  dryRunBtn.hasClickListener = true;
};

function getStringWithCap(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}
