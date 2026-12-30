/* =========================================================
   RESUMEIQ - COMPLETE RESUME BUILDER AND RESUME ANALYZER

   RESUME BUILDER
   - Seven-step wizard
   - Dynamic job-specific fields
   - Include in Resume preferences
   - Live resume preview
   - Save / Load / Delete
   - Print resume
   - AI resume summary

   RESUME ANALYZER
   - PDF / DOC / DOCX upload (Max 5 MB)
   - Five-stage scanning animation
   - Four-score ATS dashboard
   - Ten interactive analysis sections
   - Step-by-step section navigation (no extra API calls)
   - Download report & reset state
========================================================= */

(function () {
    "use strict";

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const API = {
        generateFields: "/api/resume/generate-fields",
        generateQuestions: "/api/resume/generate-questions",
        save: "/api/resume/save",
        list: "/api/resume/list",
        get: "/api/resume/",
        delete: "/api/resume/",
        upload: "/api/resume/upload",
        analyze: "/api/resume/analyze",
        aiSummary: "/api/resume/ai-summary"
    };

    const $ = (selector, parent = document) =>
        parent.querySelector(selector);

    const $$ = (selector, parent = document) =>
        [...parent.querySelectorAll(selector)];

    const esc = (value) => String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    /* =====================================================
       TOAST NOTIFICATION
    ===================================================== */

    const toast = (message, type = "info") => {

        if (
            window.RIQ &&
            typeof window.RIQ.toast === "function"
        ) {
            window.RIQ.toast(message, type);
            return;
        }

        let element = $("#resumeIQToast");

        if (!element) {

            element = document.createElement("div");

            element.id = "resumeIQToast";

            element.style.cssText = `
                position:fixed;
                right:24px;
                bottom:24px;
                z-index:99999;
                padding:14px 20px;
                border-radius:10px;
                background:#1F2A44;
                color:white;
                font-size:14px;
                box-shadow:0 8px 25px rgba(0,0,0,.18);
                max-width:350px;
            `;

            document.body.appendChild(element);
        }

        element.textContent = message;
        element.style.display = "block";

        clearTimeout(element._timer);

        element._timer = setTimeout(() => {
            element.style.display = "none";
        }, 3500);
    };

    /* =====================================================
       API REQUEST HELPER
    ===================================================== */

    async function request(url, options = {}) {

        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,

            headers: {
                ...(options.body instanceof FormData
                    ? {}
                    : {
                        "Content-Type": "application/json"
                    }),

                ...(options.headers || {})
            }
        });

        let result;

        try {
            result = await response.json();
        } catch {
            result = {};
        }

        if (!response.ok || result.success === false) {

            throw new Error(
                result.message ||
                result.error ||
                "Something went wrong. Please try again."
            );
        }

        return result;
    }

    /* =====================================================
       GENERAL HELPERS
    ===================================================== */

    const getValue = (id) => {

        const element = document.getElementById(id);

        return element
            ? element.value.trim()
            : "";
    };

    const setValue = (id, value) => {

        const element = document.getElementById(id);

        if (element) {
            element.value = value ?? "";
        }
    };

    const setStatus = (
        element,
        message,
        isError = false
    ) => {

        if (!element) return;

        element.textContent = message;

        element.style.color = isError
            ? "#DC2626"
            : "#64748B";
    };

    const asArray = (value) => {

        if (Array.isArray(value)) {
            return value;
        }

        if (value === null || value === undefined || value === "") {
            return [];
        }

        return [value];
    };

    const firstValue = (object, keys, fallback = null) => {

        if (!object || typeof object !== "object") {
            return fallback;
        }

        for (const key of keys) {

            const value = object[key];

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {
                return value;
            }
        }

        return fallback;
    };

    /* =====================================================
       RESUME BUILDER
    ===================================================== */

    const builder = $("#builderForm");

    if (builder) {

        let currentId = null;
        let currentStep = 1;

        const totalSteps = 7;

        let dynamicSections = [];

        const stepNames = [
            "Career Profile",
            "Personal Details",
            "Job Targeting",
            "Summary and Skills",
            "Experience and Projects",
            "Education and Certifications",
            "Achievements and Languages"
        ];

        const dynamicContainer = $("#geminiDynamicFields");
        const dynamicCard = $("#geminiFieldsCard");
        const dynamicStatus = $("#geminiFieldsStatus");

        /* =================================================
           REPEATED SECTION HELPERS
        ================================================= */

        function readRepeatedList(containerId, fields) {

            const container = document.getElementById(containerId);

            if (!container) return [];

            return $$(".repeat-item", container)
                .map(item => {

                    const data = {};

                    fields.forEach(field => {

                        const input = $(
                            `[name="${field}"]`,
                            item
                        );

                        data[field] = input
                            ? input.value.trim()
                            : "";
                    });

                    return data;

                })
                .filter(item =>
                    Object.values(item).some(value => value !== "")
                );
        }

        function renderRepeatedList(
            containerId,
            items,
            fields,
            labels
        ) {

            const container = document.getElementById(containerId);

            if (!container) return;

            container.innerHTML = "";

            (items || []).forEach(item => {

                addRepeatedItem(
                    containerId,
                    fields,
                    labels,
                    item
                );

            });
        }

        function addRepeatedItem(
            containerId,
            fields,
            labels,
            values = {}
        ) {

            const container = document.getElementById(containerId);

            if (!container) return;

            const item = document.createElement("div");

            item.className = "repeat-item";

            item.style.cssText = `
                position:relative;
                padding:18px;
                margin-bottom:14px;
                border:1px solid #E2E8F0;
                border-radius:12px;
                background:#FFFFFF;
            `;

            item.innerHTML = `
                <button
                    type="button"
                    class="remove-repeat-item"
                    style="
                        position:absolute;
                        right:12px;
                        top:10px;
                        border:0;
                        background:#FEE2E2;
                        color:#DC2626;
                        border-radius:7px;
                        padding:6px 10px;
                        cursor:pointer;
                    "
                >
                    Remove
                </button>

                <div style="
                    display:grid;
                    grid-template-columns:repeat(auto-fit,minmax(200px,1fr));
                    gap:12px;
                    margin-top:28px;
                ">

                    ${fields.map((field, index) => `

                        <div>

                            <label style="
                                display:block;
                                margin-bottom:6px;
                                font-size:13px;
                                font-weight:600;
                            ">
                                ${esc(labels[index])}
                            </label>

                            ${
                                field.toLowerCase().includes("description") ||
                                field.toLowerCase().includes("details") ||
                                field.toLowerCase().includes("responsibilities")

                                ? `
                                    <textarea
                                        name="${esc(field)}"
                                        rows="3"
                                        style="
                                            width:100%;
                                            box-sizing:border-box;
                                            padding:10px;
                                            border:1px solid #CBD5E1;
                                            border-radius:8px;
                                        "
                                    >${esc(values[field] || "")}</textarea>
                                `

                                : `
                                    <input
                                        type="text"
                                        name="${esc(field)}"
                                        value="${esc(values[field] || "")}"
                                        style="
                                            width:100%;
                                            box-sizing:border-box;
                                            padding:10px;
                                            border:1px solid #CBD5E1;
                                            border-radius:8px;
                                        "
                                    >
                                `
                            }

                        </div>

                    `).join("")}

                </div>
            `;

            container.appendChild(item);

            $(".remove-repeat-item", item)
                .addEventListener("click", () => {

                    item.remove();

                    renderPreview();
                });

            $$("input,textarea", item).forEach(input => {

                input.addEventListener("input", renderPreview);

            });
        }

        /* =================================================
           DYNAMIC RESUME FIELDS
        ================================================= */

        function normalizeDynamicSections(sections) {

            if (!Array.isArray(sections)) {
                return [];
            }

            return sections.map((section, sectionIndex) => ({

                id: section.id || `section_${sectionIndex}`,

                title: section.title ||
                    section.name ||
                    "Additional Information",

                description: section.description || "",

                fields: (section.fields || []).map(
                    (field, fieldIndex) => ({

                        id: field.id ||
                            `field_${fieldIndex}`,

                        label: field.label ||
                            field.question ||
                            "Additional Information",

                        placeholder: field.placeholder || "",

                        type: field.type || "textarea",

                        value: field.value || "",

                        include_in_resume:
                            field.include_in_resume !== false

                    })
                )

            }));
        }

        function renderDynamicFields(sections) {

            if (!dynamicContainer) return;

            dynamicSections = normalizeDynamicSections(sections);

            dynamicContainer.innerHTML = "";

            if (!dynamicSections.length) {

                if (dynamicCard) {
                    dynamicCard.style.display = "none";
                }

                return;
            }

            if (dynamicCard) {
                dynamicCard.style.display = "block";
            }

            dynamicSections.forEach((section, sectionIndex) => {

                const sectionElement = document.createElement("div");

                sectionElement.className = "dynamic-resume-section";

                sectionElement.style.cssText = `
                    padding:18px;
                    margin-bottom:16px;
                    border:1px solid #E2E8F0;
                    border-radius:12px;
                    background:#FFFFFF;
                `;

                sectionElement.innerHTML = `

                    <h3 style="
                        margin:0 0 8px;
                        color:#1F2A44;
                        font-size:17px;
                    ">
                        ${esc(section.title)}
                    </h3>

                    ${section.description ? `

                        <p style="
                            margin:0 0 16px;
                            color:#64748B;
                            font-size:13px;
                        ">
                            ${esc(section.description)}
                        </p>

                    ` : ""}

                    <div class="dynamic-section-fields"></div>

                `;

                const fieldsContainer = $(
                    ".dynamic-section-fields",
                    sectionElement
                );

                section.fields.forEach((field, fieldIndex) => {

                    const fieldElement = document.createElement("div");

                    fieldElement.className = "dynamic-resume-field";

                    fieldElement.style.cssText = "margin-top:18px;";

                    const inputId =
                        `dynamic_${sectionIndex}_${fieldIndex}`;

                    const checkboxId =
                        `include_${sectionIndex}_${fieldIndex}`;

                    const inputType = [
                        "text",
                        "email",
                        "number",
                        "date"
                    ].includes(field.type)
                        ? field.type
                        : "textarea";

                    fieldElement.innerHTML = `

                        <label
                            for="${inputId}"
                            style="
                                display:block;
                                margin-bottom:7px;
                                font-weight:600;
                                font-size:14px;
                                color:#1F2A44;
                            "
                        >
                            ${esc(field.label)}
                        </label>

                        ${
                            inputType === "textarea"

                            ? `
                                <textarea
                                    id="${inputId}"
                                    class="dynamic-resume-input"
                                    data-dynamic-section="${sectionIndex}"
                                    data-dynamic-field="${fieldIndex}"
                                    rows="3"
                                    placeholder="${esc(field.placeholder)}"
                                    style="
                                        width:100%;
                                        box-sizing:border-box;
                                        padding:12px;
                                        border:1px solid #CBD5E1;
                                        border-radius:9px;
                                        resize:vertical;
                                    "
                                >${esc(field.value)}</textarea>
                            `

                            : `
                                <input
                                    id="${inputId}"
                                    class="dynamic-resume-input"
                                    data-dynamic-section="${sectionIndex}"
                                    data-dynamic-field="${fieldIndex}"
                                    type="${inputType}"
                                    value="${esc(field.value)}"
                                    placeholder="${esc(field.placeholder)}"
                                    style="
                                        width:100%;
                                        box-sizing:border-box;
                                        padding:12px;
                                        border:1px solid #CBD5E1;
                                        border-radius:9px;
                                    "
                                >
                            `
                        }

                        <label
                            for="${checkboxId}"
                            style="
                                display:flex;
                                align-items:center;
                                gap:8px;
                                margin-top:10px;
                                font-size:13px;
                                color:#475569;
                                cursor:pointer;
                            "
                        >

                            <input
                                id="${checkboxId}"
                                type="checkbox"
                                class="dynamic-resume-include"
                                data-dynamic-section="${sectionIndex}"
                                data-dynamic-field="${fieldIndex}"
                                ${field.include_in_resume !== false ? "checked" : ""}
                            >

                            Include in resume

                        </label>

                    `;

                    fieldsContainer.appendChild(fieldElement);

                });

                dynamicContainer.appendChild(sectionElement);

            });

            $$(".dynamic-resume-input, .dynamic-resume-include", dynamicContainer)
                .forEach(element => {

                    element.addEventListener(
                        "input",
                        collectDynamicFields
                    );

                    element.addEventListener("change", () => {

                        collectDynamicFields();

                        renderPreview();

                    });

                });

            setStatus(
                dynamicStatus,
                "Complete the additional information below."
            );
        }

        function collectDynamicFields() {

            $$(".dynamic-resume-input", dynamicContainer || document)
                .forEach(input => {

                    const sectionIndex =
                        Number(input.dataset.dynamicSection);

                    const fieldIndex =
                        Number(input.dataset.dynamicField);

                    const section = dynamicSections[sectionIndex];

                    const field = section?.fields[fieldIndex];

                    if (!field) return;

                    field.value = input.value;

                    const checkbox = $(
                        `.dynamic-resume-include[data-dynamic-section="${sectionIndex}"][data-dynamic-field="${fieldIndex}"]`,
                        dynamicContainer
                    );

                    field.include_in_resume = checkbox
                        ? checkbox.checked
                        : true;

                });

            renderPreview();

            return dynamicSections;
        }

        async function generateDynamicFields() {

            const jobTitle =
                getValue("target_job") ||
                getValue("targetResumeJobTitle");

            const companyName =
                getValue("target_company") ||
                getValue("targetResumeCompany");

            const jobDescription =
                getValue("job_description") ||
                getValue("targetResumeDescription");

            const resumeLanguage =
                getValue("resume_language") ||
                getValue("targetResumeLanguage") ||
                "English";

            if (!jobTitle) {

                toast(
                    "Please enter your target job title.",
                    "error"
                );

                return;
            }

            setStatus(
                dynamicStatus,
                "Preparing editable resume fields..."
            );

            try {

                const result = await request(API.generateFields, {

                    method: "POST",

                    body: JSON.stringify({

                        job_title: jobTitle,

                        company_name: companyName,

                        job_description: jobDescription,

                        resume_language: resumeLanguage

                    })

                });

                const sections =
                    result.sections ||
                    result.fields ||
                    result.data?.sections ||
                    [];

                renderDynamicFields(sections);

                setStatus(
                    dynamicStatus,
                    "Your editable resume fields are ready."
                );

                toast(
                    "Resume fields are ready.",
                    "success"
                );

                return sections;

            } catch (error) {

                setStatus(
                    dynamicStatus,
                    error.message,
                    true
                );

                toast(error.message, "error");
            }
        }

        /* =================================================
           COLLECT ALL RESUME DATA
        ================================================= */

        function collect() {

            collectDynamicFields();

            return {

                career_type: getValue("career_type"),

                industry: getValue("industry"),

                target_job: getValue("target_job"),

                years_experience: getValue("years_experience"),

                resume_language: getValue("resume_language"),

                resume_format: getValue("resume_format"),

                career_goal: getValue("career_goal"),

                full_name: getValue("full_name"),

                role: getValue("role"),

                email: getValue("email"),

                phone: getValue("phone"),

                location: getValue("location"),

                links: getValue("links"),

                target_company: getValue("target_company"),

                job_description: getValue("job_description"),

                summary: getValue("summary"),

                skills: getValue("skills"),

                dynamic_sections: dynamicSections,

                experience: readRepeatedList("expList", [
                    "job_title",
                    "company",
                    "location",
                    "start_date",
                    "end_date",
                    "description"
                ]),

                projects: readRepeatedList("projectList", [
                    "project_name",
                    "technologies",
                    "project_link",
                    "description"
                ]),

                education: readRepeatedList("eduList", [
                    "degree",
                    "institution",
                    "location",
                    "start_date",
                    "end_date",
                    "grade"
                ]),

                certifications: readRepeatedList("certList", [
                    "certification_name",
                    "organization",
                    "date",
                    "credential_link"
                ]),

                achievements: readRepeatedList("achievementList", [
                    "achievement",
                    "organization",
                    "date",
                    "details"
                ]),

                languages: readRepeatedList("languageList", [
                    "language",
                    "proficiency"
                ])

            };
        }

        /* =================================================
           POPULATE RESUME DATA
        ================================================= */

        function populate(data = {}) {

            const simpleFields = [

                "career_type",
                "industry",
                "target_job",
                "years_experience",
                "resume_language",
                "resume_format",
                "career_goal",
                "full_name",
                "role",
                "email",
                "phone",
                "location",
                "links",
                "target_company",
                "job_description",
                "summary",
                "skills"

            ];

            simpleFields.forEach(field => {
                setValue(field, data[field] || "");
            });

            renderRepeatedList(
                "expList",
                data.experience || [],
                [
                    "job_title",
                    "company",
                    "location",
                    "start_date",
                    "end_date",
                    "description"
                ],
                [
                    "Job Title",
                    "Company",
                    "Location",
                    "Start Date",
                    "End Date",
                    "Responsibilities"
                ]
            );

            renderRepeatedList(
                "projectList",
                data.projects || [],
                [
                    "project_name",
                    "technologies",
                    "project_link",
                    "description"
                ],
                [
                    "Project Name",
                    "Technologies",
                    "Project Link",
                    "Description"
                ]
            );

            renderRepeatedList(
                "eduList",
                data.education || [],
                [
                    "degree",
                    "institution",
                    "location",
                    "start_date",
                    "end_date",
                    "grade"
                ],
                [
                    "Degree",
                    "Institution",
                    "Location",
                    "Start Date",
                    "End Date",
                    "Grade"
                ]
            );

            renderRepeatedList(
                "certList",
                data.certifications || [],
                [
                    "certification_name",
                    "organization",
                    "date",
                    "credential_link"
                ],
                [
                    "Certification",
                    "Organization",
                    "Date",
                    "Credential Link"
                ]
            );

            renderRepeatedList(
                "achievementList",
                data.achievements || [],
                [
                    "achievement",
                    "organization",
                    "date",
                    "details"
                ],
                [
                    "Achievement",
                    "Organization",
                    "Date",
                    "Details"
                ]
            );

            renderRepeatedList(
                "languageList",
                data.languages || [],
                [
                    "language",
                    "proficiency"
                ],
                [
                    "Language",
                    "Proficiency"
                ]
            );

            renderDynamicFields(
                data.dynamic_sections || []
            );

            renderPreview();
        }

        /* =================================================
           RESUME PREVIEW
        ================================================= */

        function renderPreview() {

            const preview = $("#preview");

            if (!preview) return;

            const data = collectWithoutPreview();

            const dynamicHTML =
                (data.dynamic_sections || [])
                    .map(section => {

                        const fields = (section.fields || [])
                            .filter(field =>
                                field.include_in_resume !== false &&
                                String(field.value || "").trim()
                            );

                        if (!fields.length) return "";

                        return `

                            <section class="preview-section">

                                <h3>${esc(section.title)}</h3>

                                ${fields.map(field => `

                                    <div class="preview-entry">

                                        <strong>${esc(field.label)}</strong>

                                        <p>
                                            ${esc(field.value).replace(/\n/g, "<br>")}
                                        </p>

                                    </div>

                                `).join("")}

                            </section>

                        `;

                    }).join("");

            const experienceHTML =
                (data.experience || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.job_title)}</strong>

                        <div>
                            ${esc(item.company)}
                            ${item.location ? " • " + esc(item.location) : ""}
                        </div>

                        <small>
                            ${esc(item.start_date)}
                            ${item.end_date ? " - " + esc(item.end_date) : ""}
                        </small>

                        <p>
                            ${esc(item.description).replace(/\n/g, "<br>")}
                        </p>

                    </div>

                `).join("");

            const projectHTML =
                (data.projects || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.project_name)}</strong>

                        <div>${esc(item.technologies)}</div>

                        ${
                            item.project_link
                                ? `<div>${esc(item.project_link)}</div>`
                                : ""
                        }

                        <p>
                            ${esc(item.description).replace(/\n/g, "<br>")}
                        </p>

                    </div>

                `).join("");

            const educationHTML =
                (data.education || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.degree)}</strong>

                        <div>${esc(item.institution)}</div>

                        <small>
                            ${esc(item.start_date)}
                            ${item.end_date ? " - " + esc(item.end_date) : ""}
                            ${item.grade ? " • " + esc(item.grade) : ""}
                        </small>

                    </div>

                `).join("");

            const certificationHTML =
                (data.certifications || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.certification_name)}</strong>

                        <div>${esc(item.organization)}</div>

                        <small>${esc(item.date)}</small>

                    </div>

                `).join("");

            const achievementHTML =
                (data.achievements || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.achievement)}</strong>

                        <div>${esc(item.organization)}</div>

                        <small>${esc(item.date)}</small>

                        <p>${esc(item.details)}</p>

                    </div>

                `).join("");

            const languageHTML =
                (data.languages || []).map(item => `

                    <div class="preview-entry">

                        <strong>${esc(item.language)}</strong>

                        ${item.proficiency
                            ? " - " + esc(item.proficiency)
                            : ""
                        }

                    </div>

                `).join("");

            preview.innerHTML = `

                <div class="resume-preview-document">

                    <header class="preview-header">

                        <h1>
                            ${esc(data.full_name || "Your Name")}
                        </h1>

                        <h2>
                            ${esc(data.role || data.target_job)}
                        </h2>

                        <div class="preview-contact">

                            ${[
                                data.email,
                                data.phone,
                                data.location,
                                data.links
                            ].filter(Boolean).map(esc).join(" | ")}

                        </div>

                    </header>

                    ${data.summary ? `

                        <section class="preview-section">

                            <h3>Professional Summary</h3>

                            <p>
                                ${esc(data.summary).replace(/\n/g, "<br>")}
                            </p>

                        </section>

                    ` : ""}

                    ${data.skills ? `

                        <section class="preview-section">

                            <h3>Skills</h3>

                            <p>
                                ${esc(data.skills).replace(/\n/g, "<br>")}
                            </p>

                        </section>

                    ` : ""}

                    ${experienceHTML ? `

                        <section class="preview-section">

                            <h3>Work Experience</h3>

                            ${experienceHTML}

                        </section>

                    ` : ""}

                    ${projectHTML ? `

                        <section class="preview-section">

                            <h3>Projects</h3>

                            ${projectHTML}

                        </section>

                    ` : ""}

                    ${educationHTML ? `

                        <section class="preview-section">

                            <h3>Education</h3>

                            ${educationHTML}

                        </section>

                    ` : ""}

                    ${certificationHTML ? `

                        <section class="preview-section">

                            <h3>Certifications</h3>

                            ${certificationHTML}

                        </section>

                    ` : ""}

                    ${achievementHTML ? `

                        <section class="preview-section">

                            <h3>Achievements</h3>

                            ${achievementHTML}

                        </section>

                    ` : ""}

                    ${languageHTML ? `

                        <section class="preview-section">

                            <h3>Languages</h3>

                            ${languageHTML}

                        </section>

                    ` : ""}

                    ${dynamicHTML}

                </div>

            `;
        }

        function collectWithoutPreview() {

            return {

                full_name: getValue("full_name"),

                role: getValue("role"),

                email: getValue("email"),

                phone: getValue("phone"),

                location: getValue("location"),

                links: getValue("links"),

                target_job: getValue("target_job"),

                summary: getValue("summary"),

                skills: getValue("skills"),

                experience: readRepeatedList("expList", [
                    "job_title",
                    "company",
                    "location",
                    "start_date",
                    "end_date",
                    "description"
                ]),

                projects: readRepeatedList("projectList", [
                    "project_name",
                    "technologies",
                    "project_link",
                    "description"
                ]),

                education: readRepeatedList("eduList", [
                    "degree",
                    "institution",
                    "location",
                    "start_date",
                    "end_date",
                    "grade"
                ]),

                certifications: readRepeatedList("certList", [
                    "certification_name",
                    "organization",
                    "date",
                    "credential_link"
                ]),

                achievements: readRepeatedList("achievementList", [
                    "achievement",
                    "organization",
                    "date",
                    "details"
                ]),

                languages: readRepeatedList("languageList", [
                    "language",
                    "proficiency"
                ]),

                dynamic_sections: dynamicSections

            };
        }

        /* =================================================
           STEP NAVIGATION
        ================================================= */

        function showStep(step) {

            currentStep = Math.max(
                1,
                Math.min(totalSteps, step)
            );

            $$(".builder-section").forEach(section => {

                const sectionStep =
                    Number(section.dataset.builderStep);

                section.style.display =
                    sectionStep === currentStep
                        ? "block"
                        : "none";

            });

            const label = $("#builderStepLabel");
            const count = $("#builderStepCount");
            const progress = $("#builderProgressBar");

            if (label) {
                label.textContent = stepNames[currentStep - 1];
            }

            if (count) {
                count.textContent =
                    `${currentStep} / ${totalSteps}`;
            }

            if (progress) {
                progress.style.width =
                    `${(currentStep / totalSteps) * 100}%`;
            }

            $$("[data-step-dot]").forEach(dot => {

                const dotStep =
                    Number(dot.dataset.stepDot);

                dot.classList.toggle(
                    "active",
                    dotStep === currentStep
                );

                dot.classList.toggle(
                    "completed",
                    dotStep < currentStep
                );

            });

            const back = $("#builderBack");
            const next = $("#builderNext");
            const finish = $("#builderFinish");
            const finalActions = $("#builderFinalActions");

            if (back) {
                back.style.display =
                    currentStep === 1 ? "none" : "";
            }

            if (next) {
                next.style.display =
                    currentStep === totalSteps ? "none" : "";
            }

            if (finish) {
                finish.style.display =
                    currentStep === totalSteps ? "" : "none";
            }

            if (finalActions) {
                finalActions.style.display =
                    currentStep === totalSteps ? "flex" : "none";
            }

            renderPreview();
        }

        function validateStep(step) {

            if (step === 1 && !getValue("target_job")) {

                toast(
                    "Please enter your target job title.",
                    "error"
                );

                return false;
            }

            if (step === 2 && !getValue("full_name")) {

                toast(
                    "Please enter your full name.",
                    "error"
                );

                return false;
            }

            return true;
        }

        $("#builderNext")?.addEventListener("click", () => {

            if (!validateStep(currentStep)) return;

            showStep(currentStep + 1);

        });

        $("#builderBack")?.addEventListener("click", () => {

            showStep(currentStep - 1);

        });

        $("#builderFinish")?.addEventListener("click", () => {

            renderPreview();

            showStep(totalSteps);

        });

        $$("[data-step-dot]").forEach(dot => {

            dot.addEventListener("click", () => {

                const step = Number(dot.dataset.stepDot);

                if (step <= currentStep) {
                    showStep(step);
                }

            });

        });

        /* =================================================
           ADD REPEATED ITEMS
        ================================================= */

        $("#addExp")?.addEventListener("click", () => {

            addRepeatedItem(
                "expList",
                [
                    "job_title",
                    "company",
                    "location",
                    "start_date",
                    "end_date",
                    "description"
                ],
                [
                    "Job Title",
                    "Company",
                    "Location",
                    "Start Date",
                    "End Date",
                    "Responsibilities"
                ]
            );

        });

        $("#addProject")?.addEventListener("click", () => {

            addRepeatedItem(
                "projectList",
                [
                    "project_name",
                    "technologies",
                    "project_link",
                    "description"
                ],
                [
                    "Project Name",
                    "Technologies",
                    "Project Link",
                    "Description"
                ]
            );

        });

        $("#addEdu")?.addEventListener("click", () => {

            addRepeatedItem(
                "eduList",
                [
                    "degree",
                    "institution",
                    "location",
                    "start_date",
                    "end_date",
                    "grade"
                ],
                [
                    "Degree",
                    "Institution",
                    "Location",
                    "Start Date",
                    "End Date",
                    "Grade"
                ]
            );

        });

        $("#addCert")?.addEventListener("click", () => {

            addRepeatedItem(
                "certList",
                [
                    "certification_name",
                    "organization",
                    "date",
                    "credential_link"
                ],
                [
                    "Certification",
                    "Organization",
                    "Date",
                    "Credential Link"
                ]
            );

        });

        $("#addAchievement")?.addEventListener("click", () => {

            addRepeatedItem(
                "achievementList",
                [
                    "achievement",
                    "organization",
                    "date",
                    "details"
                ],
                [
                    "Achievement",
                    "Organization",
                    "Date",
                    "Details"
                ]
            );

        });

        $("#addLanguage")?.addEventListener("click", () => {

            addRepeatedItem(
                "languageList",
                [
                    "language",
                    "proficiency"
                ],
                [
                    "Language",
                    "Proficiency"
                ]
            );

        });

        /* =================================================
           SAVE RESUME
        ================================================= */

        async function saveResume() {

            const data = collect();

            if (!data.full_name) {

                toast(
                    "Please enter your name before saving.",
                    "error"
                );

                showStep(2);

                return;
            }

            const saveButton = $("#saveBtn");

            if (saveButton) {

                saveButton.disabled = true;

                saveButton.dataset.originalText =
                    saveButton.textContent;

                saveButton.textContent = "Saving...";
            }

            try {

                const title =
                    `${data.full_name} - ${data.target_job || "Resume"}`;

                const result = await request(API.save, {

                    method: "POST",

                    body: JSON.stringify({

                        id: currentId,

                        data: data,

                        title: title

                    })

                });

                const savedResume =
                    result.resume ||
                    result.data ||
                    result;

                currentId =
                    savedResume.id ||
                    result.id ||
                    result.resume_id ||
                    currentId;

                toast(
                    "Resume saved successfully.",
                    "success"
                );

                await loadSavedResumes();

            } catch (error) {

                toast(error.message, "error");

            } finally {

                if (saveButton) {

                    saveButton.disabled = false;

                    saveButton.textContent =
                        saveButton.dataset.originalText ||
                        "Save Resume";
                }
            }
        }

        $("#saveBtn")?.addEventListener("click", saveResume);

        /* =================================================
           LOAD SAVED RESUMES
        ================================================= */

        async function loadSavedResumes() {

            const container = $("#savedList");

            if (!container) return;

            container.innerHTML =
                "<p>Loading saved resumes...</p>";

            try {

                const result = await request(API.list);

                const resumes =
                    result.resumes ||
                    result.data ||
                    result.items ||
                    [];

                const savedPicker = $("#savedPicker");

                if (savedPicker) {

                    const previousValue = savedPicker.value;

                    savedPicker.innerHTML = `
                        <option value="">
                            Choose your saved resume...
                        </option>
                    `;

                    resumes.forEach(resume => {

                        const option =
                            document.createElement("option");

                        option.value = resume.id;

                        option.textContent =
                            resume.title || "My Resume";

                        savedPicker.appendChild(option);

                    });

                    savedPicker.value = previousValue;
                }

                if (!resumes.length) {

                    container.innerHTML = `
                        <p style="color:#64748B;">
                            No saved resumes yet.
                        </p>
                    `;

                    return;
                }

                container.innerHTML = resumes.map(resume => `

                    <div
                        class="saved-resume-item"
                        data-resume-id="${esc(resume.id)}"
                        style="
                            display:flex;
                            justify-content:space-between;
                            align-items:center;
                            gap:12px;
                            padding:14px;
                            margin-bottom:10px;
                            border:1px solid #E2E8F0;
                            border-radius:10px;
                        "
                    >

                        <div>

                            <strong>
                                ${esc(resume.title || "My Resume")}
                            </strong>

                            <div style="
                                margin-top:4px;
                                font-size:12px;
                                color:#64748B;
                            ">
                                ${esc(
                                    resume.updated_at ||
                                    resume.created_at ||
                                    ""
                                )}
                            </div>

                        </div>

                        <div style="display:flex;gap:8px;">

                            <button
                                type="button"
                                class="open-saved-resume"
                                data-id="${esc(resume.id)}"
                            >
                                Open
                            </button>

                            <button
                                type="button"
                                class="delete-saved-resume"
                                data-id="${esc(resume.id)}"
                            >
                                Delete
                            </button>

                        </div>

                    </div>

                `).join("");

            } catch (error) {

                container.innerHTML = `
                    <p style="color:#DC2626;">
                        ${esc(error.message)}
                    </p>
                `;
            }
        }

        async function openSavedResume(id) {

            try {

                const result = await request(
                    API.get + encodeURIComponent(id)
                );

                const resume =
                    result.resume ||
                    result.data ||
                    result;

                currentId = resume.id || id;

                let data =
                    resume.builder_data ||
                    resume.data ||
                    resume;

                if (typeof data === "string") {
                    data = JSON.parse(data);
                }

                populate(data);

                showStep(1);

                toast(
                    "Resume loaded successfully.",
                    "success"
                );

            } catch (error) {

                toast(error.message, "error");
            }
        }

        async function deleteSavedResume(id) {

            if (!window.confirm(
                "Are you sure you want to delete this resume?"
            )) {
                return;
            }

            try {

                await request(
                    API.delete + encodeURIComponent(id),
                    {
                        method: "DELETE"
                    }
                );

                if (String(currentId) === String(id)) {
                    currentId = null;
                }

                toast(
                    "Resume deleted successfully.",
                    "success"
                );

                await loadSavedResumes();

            } catch (error) {

                toast(error.message, "error");
            }
        }

        $("#savedList")?.addEventListener("click", event => {

            const openButton =
                event.target.closest(".open-saved-resume");

            const deleteButton =
                event.target.closest(".delete-saved-resume");

            if (openButton) {
                openSavedResume(openButton.dataset.id);
            }

            if (deleteButton) {
                deleteSavedResume(deleteButton.dataset.id);
            }

        });

        $("#savedPicker")?.addEventListener("change", event => {

            const id = event.target.value;

            if (id) {
                openSavedResume(id);
            }

        });

        /* =================================================
           PRINT RESUME
        ================================================= */

        $("#printBtn")?.addEventListener("click", () => {

            const preview = $("#preview");

            if (!preview) {

                toast(
                    "Resume preview is not available.",
                    "error"
                );

                return;
            }

            const printWindow = window.open("", "_blank");

            if (!printWindow) {

                toast(
                    "Please allow pop-ups to print your resume.",
                    "error"
                );

                return;
            }

            printWindow.document.write(`

                <!DOCTYPE html>

                <html>

                <head>

                    <title>Resume</title>

                    <style>

                        body {
                            font-family:Arial,sans-serif;
                            color:#1F2937;
                            max-width:800px;
                            margin:35px auto;
                            padding:20px;
                            line-height:1.5;
                        }

                        h1 {
                            font-size:28px;
                            margin-bottom:5px;
                            color:#1F2A44;
                        }

                        h2 {
                            font-size:17px;
                            margin-top:0;
                        }

                        h3 {
                            font-size:15px;
                            border-bottom:1px solid #CBD5E1;
                            padding-bottom:6px;
                            margin-top:24px;
                            text-transform:uppercase;
                        }

                        p {
                            white-space:normal;
                        }

                        .preview-entry {
                            margin-bottom:14px;
                        }

                        .preview-contact {
                            font-size:12px;
                        }

                        @media print {

                            body {
                                margin:0;
                                padding:15px;
                            }

                        }

                    </style>

                </head>

                <body>

                    ${preview.innerHTML}

                    <script>

                        window.onload = function() {
                            window.print();
                        };

                    <\/script>

                </body>

                </html>

            `);

            printWindow.document.close();

        });

        /* =================================================
           AI SUMMARY
        ================================================= */

        $("#aiSummaryBtn")?.addEventListener("click", async () => {

            const summaryField = $("#summary");

            if (!summaryField) return;

            const data = collect();

            const button = $("#aiSummaryBtn");

            const originalText = button?.textContent;

            if (button) {

                button.disabled = true;

                button.textContent = "Preparing...";
            }

            try {

                const result = await request(API.aiSummary, {

                    method: "POST",

                    body: JSON.stringify({

                        role: data.target_job || data.role,

                        skills: data.skills,

                        experience: JSON.stringify({

                            experience_level: data.years_experience,

                            experience: data.experience,

                            projects: data.projects

                        })

                    })

                });

                summaryField.value =
                    result.summary ||
                    result.data?.summary ||
                    result.text ||
                    "";

                renderPreview();

                toast(
                    "Professional summary updated.",
                    "success"
                );

            } catch (error) {

                toast(error.message, "error");

            } finally {

                if (button) {

                    button.disabled = false;

                    button.textContent =
                        originalText || "Generate Summary";
                }
            }
        });

        /* =================================================
           LIVE PREVIEW LISTENERS
        ================================================= */

        builder.addEventListener("input", event => {

            if (event.target.matches("input,textarea,select")) {
                renderPreview();
            }

        });

        builder.addEventListener("change", renderPreview);

        /* =================================================
           TARGET RESUME DATA FROM SIDEBAR POPUP
        ================================================= */

        function loadPendingTarget() {

            const raw = sessionStorage.getItem(
                "resumeiq_pending_target"
            );

            if (!raw) return;

            try {

                const target = JSON.parse(raw);

                setValue(
                    "target_job",
                    target.job_title ||
                    target.jobTitle ||
                    ""
                );

                setValue(
                    "target_company",
                    target.company_name ||
                    target.company ||
                    ""
                );

                setValue(
                    "job_description",
                    target.job_description ||
                    target.description ||
                    ""
                );

                setValue(
                    "resume_language",
                    target.resume_language ||
                    target.language ||
                    "English"
                );

                sessionStorage.removeItem(
                    "resumeiq_pending_target"
                );

                const params = new URLSearchParams(
                    window.location.search
                );

                if (params.get("generate") === "1") {

                    setTimeout(() => {
                        generateDynamicFields();
                    }, 500);

                }

            } catch (error) {

                console.error(
                    "Unable to read target resume details:",
                    error
                );
            }
        }

        /* =================================================
           INITIALIZE BUILDER
        ================================================= */

        loadPendingTarget();

        showStep(1);

        renderPreview();

        loadSavedResumes();

        /* =================================================
           OPTIONAL GLOBAL FUNCTIONS
        ================================================= */

        window.ResumeIQBuilder = {

            collect,

            populate,

            renderPreview,

            generateDynamicFields,

            loadSavedResumes,

            saveResume,

            showStep

        };

    }

    /* =====================================================
       RESUME ANALYZER
    ===================================================== */

    const analyzerForm =
        $("#analyzerForm") ||
        $("#resumeAnalyzerForm") ||
        $("#uploadResumeForm");

    if (analyzerForm) {

        const MAX_FILE_BYTES = 5 * 1024 * 1024;
        const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];
        const UNAVAILABLE_TEXT = "Information not available for this analysis.";

        const fileInput = $(
            "#fileInput, #resumeFile, #resumeUpload, input[type='file'][name='file'], input[type='file'][name='resume']",
            analyzerForm
        );

        const uploadZone = $("#uploadZone", analyzerForm);
        const browseFileBtn = $("#browseFileBtn", analyzerForm);
        const selectedFileInfo = $("#selectedFileInfo", analyzerForm);
        const selectedFileTypeBadge = $("#selectedFileTypeBadge", analyzerForm);
        const selectedFileName = $("#selectedFileName", analyzerForm);
        const selectedFileSize = $("#selectedFileSize", analyzerForm);
        const removeSelectedFile = $("#removeSelectedFile", analyzerForm);
        const uploadStatus = $("#uploadStatus", analyzerForm);
        const resumeText = $("#resumeText", analyzerForm);
        const savedPicker = $("#savedPicker", analyzerForm);

        const loadingSection = $("#analyzerLoading");
        const resultsSection = $("#results");
        const progressBar = $("#analysisProgressBar");
        const progressText = $("#analysisProgressText");
        const analysisStatus = $("#analysisStatus");
        const processingSteps = $$("[data-analysis-step]");

        const analyzeButton = $(
            "#analyzeResumeBtn, #analyzeBtn, button[type='submit']",
            analyzerForm
        );

        const workspace = $(".analyzer-workspace");

        let selectedUploadFile = null;
        let processingTimer = null;
        let currentProcessingStep = 0;
        let currentProgressValue = 0;

        let latestAnalysisResult = null;
        let latestExtractedText = "";
        let latestUploadedFileName = "";
        let latestReportContext = {};
        let activeSectionIndex = null;

        /* =================================================
           FILE VALIDATION & SELECTION HELPERS
        ================================================= */

        function setUploadStatusMessage(message, isError = false) {
            if (!uploadStatus) return;
            uploadStatus.textContent = message || "";
            uploadStatus.classList.toggle("is-error", Boolean(isError));
        }

        function formatFileSize(bytes) {
            if (!Number.isFinite(bytes) || bytes <= 0) {
                return "0 KB";
            }
            if (bytes < 1024 * 1024) {
                return `${Math.max(1, Math.round(bytes / 1024))} KB`;
            }
            return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
        }

        function getFileExtension(filename) {
            const name = String(filename || "");
            const dotIndex = name.lastIndexOf(".");
            return dotIndex >= 0
                ? name.slice(dotIndex).toLowerCase()
                : "";
        }

        function validateSelectedFile(file) {
            if (!file) {
                return "Please select a resume file (PDF, DOC, or DOCX) to analyze.";
            }

            const ext = getFileExtension(file.name);
            if (!ALLOWED_EXTENSIONS.includes(ext)) {
                return "Unsupported file format. Please upload a PDF, DOC, or DOCX file.";
            }

            if (file.size > MAX_FILE_BYTES) {
                return "File size exceeds the 5 MB maximum limit.";
            }

            if (file.size === 0) {
                return "The selected file appears to be empty.";
            }

            return null;
        }

        function displaySelectedFile(file) {
            if (!file) return;

            const ext = getFileExtension(file.name)
                .replace(".", "")
                .toUpperCase() || "FILE";

            if (selectedFileTypeBadge) {
                selectedFileTypeBadge.textContent = ext;
            }

            if (selectedFileName) {
                selectedFileName.textContent = file.name;
            }

            if (selectedFileSize) {
                selectedFileSize.textContent = formatFileSize(file.size);
            }

            if (selectedFileInfo) {
                selectedFileInfo.hidden = false;
            }
        }

        function clearSelectedFile() {
            selectedUploadFile = null;

            if (fileInput) {
                fileInput.value = "";
            }

            if (selectedFileInfo) {
                selectedFileInfo.hidden = true;
            }

            if (selectedFileName) {
                selectedFileName.textContent = "";
            }

            if (selectedFileSize) {
                selectedFileSize.textContent = "";
            }

            if (selectedFileTypeBadge) {
                selectedFileTypeBadge.textContent = "PDF";
            }

            setUploadStatusMessage("");
        }

        function handleIncomingFile(file) {
            if (!file) return;

            const validationError = validateSelectedFile(file);
            if (validationError) {
                clearSelectedFile();
                setUploadStatusMessage(validationError, true);
                toast(validationError, "error");
                return;
            }

            selectedUploadFile = file;
            displaySelectedFile(file);
            setUploadStatusMessage("File ready for ATS analysis.", false);

            if (savedPicker) {
                savedPicker.value = "";
            }

            if (resumeText) {
                resumeText.value = "";
            }
        }

        if (browseFileBtn && fileInput) {
            browseFileBtn.addEventListener("click", event => {
                event.stopPropagation();
                fileInput.click();
            });
        }

        if (uploadZone && fileInput) {
            uploadZone.addEventListener("click", event => {
                if (browseFileBtn && browseFileBtn.contains(event.target)) {
                    return;
                }
                fileInput.click();
            });

            uploadZone.addEventListener("keydown", event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    fileInput.click();
                }
            });

            uploadZone.addEventListener("dragover", event => {
                event.preventDefault();
                uploadZone.classList.add("drag-over");
            });

            uploadZone.addEventListener("dragleave", () => {
                uploadZone.classList.remove("drag-over");
            });

            uploadZone.addEventListener("drop", event => {
                event.preventDefault();
                uploadZone.classList.remove("drag-over");

                const files = event.dataTransfer?.files;
                if (!files || !files.length) return;

                const droppedFile = files[0];

                try {
                    const dt = new DataTransfer();
                    dt.items.add(droppedFile);
                    fileInput.files = dt.files;
                } catch {
                    // Fallback relies on selectedUploadFile
                }

                handleIncomingFile(droppedFile);
            });
        }

        if (fileInput) {
            fileInput.addEventListener("change", () => {
                const file = fileInput.files?.[0] || null;
                if (file) {
                    handleIncomingFile(file);
                }
            });
        }

        if (removeSelectedFile) {
            removeSelectedFile.addEventListener("click", () => {
                clearSelectedFile();
            });
        }

        /* =================================================
           ANALYZER PROGRESS ANIMATION (REAL BACKEND STAGES)
        ================================================= */

        const processingMessages = [
            "Uploading your resume file...",
            "Extracting text and structure from your document...",
            "Checking ATS compatibility and formatting...",
            "Analyzing skills and keyword coverage...",
            "Generating your interactive analysis report..."
        ];

        function updateProgress(value) {
            currentProgressValue = Math.max(0, Math.min(100, value));

            if (progressBar) {
                progressBar.style.width = `${currentProgressValue}%`;
            }

            if (progressText) {
                progressText.textContent = `${Math.round(currentProgressValue)}%`;
            }
        }

        function updateProcessingStep(stepNumber) {
            currentProcessingStep = Math.max(0, Math.min(5, stepNumber));

            processingSteps.forEach(step => {
                const number = Number(step.dataset.analysisStep);
                const statusEl = $(".processing-step-status", step);

                step.classList.remove("active", "completed");

                if (number < currentProcessingStep) {
                    step.classList.add("completed");
                    if (statusEl) {
                        statusEl.textContent = "Done";
                    }
                } else if (number === currentProcessingStep) {
                    step.classList.add("active");
                    if (statusEl) {
                        statusEl.textContent = "In Progress";
                    }
                } else if (statusEl) {
                    statusEl.textContent = "Pending";
                }
            });

            if (analysisStatus && currentProcessingStep >= 1) {
                analysisStatus.textContent =
                    processingMessages[currentProcessingStep - 1] ||
                    "Analyzing your resume...";
            }
        }

        function startAnalysisAnimation() {
            stopAnalysisAnimation();

            if (workspace) {
                workspace.hidden = true;
                workspace.style.display = "none";
            }

            if (resultsSection) {
                resultsSection.hidden = true;
                resultsSection.style.display = "none";
                resultsSection.innerHTML = "";
            }

            if (loadingSection) {
                loadingSection.hidden = false;
                loadingSection.style.display = "block";
            }

            updateProgress(8);
            updateProcessingStep(1);
        }

        function beginBackendAnalyzeProgress() {
            stopAnalysisAnimation();

            updateProgress(45);
            updateProcessingStep(3);

            processingTimer = setInterval(() => {
                if (currentProgressValue < 88) {
                    const increment = currentProgressValue < 70 ? 4 : 2;
                    updateProgress(Math.min(88, currentProgressValue + increment));
                }

                if (currentProgressValue >= 78 && currentProcessingStep < 5) {
                    updateProcessingStep(5);
                } else if (currentProgressValue >= 60 && currentProcessingStep < 4) {
                    updateProcessingStep(4);
                }
            }, 600);
        }

        function stopAnalysisAnimation() {
            if (processingTimer) {
                clearInterval(processingTimer);
                processingTimer = null;
            }
        }

        function completeAnalysisAnimation() {
            stopAnalysisAnimation();

            processingSteps.forEach(step => {
                step.classList.remove("active");
                step.classList.add("completed");
                const statusEl = $(".processing-step-status", step);
                if (statusEl) {
                    statusEl.textContent = "Done";
                }
            });

            updateProgress(100);

            if (analysisStatus) {
                analysisStatus.textContent =
                    "Analysis complete. Opening your dashboard...";
            }
        }

        function showAnalysisError() {
            stopAnalysisAnimation();

            if (loadingSection) {
                loadingSection.hidden = true;
                loadingSection.style.display = "none";
            }

            if (workspace) {
                workspace.hidden = false;
                workspace.style.display = "";
            }

            if (resultsSection) {
                resultsSection.hidden = true;
                resultsSection.style.display = "none";
            }
        }

        function resetAnalyzerToInitial(clearFile = true) {
            stopAnalysisAnimation();

            if (clearFile) {
                clearSelectedFile();
                latestAnalysisResult = null;
                latestExtractedText = "";
                latestUploadedFileName = "";
                latestReportContext = {};
                activeSectionIndex = null;

                if (resultsSection) {
                    resultsSection.innerHTML = "";
                }
            }

            if (loadingSection) {
                loadingSection.hidden = true;
                loadingSection.style.display = "none";
            }

            if (resultsSection) {
                resultsSection.hidden = true;
                resultsSection.style.display = "none";
            }

            if (workspace) {
                workspace.hidden = false;
                workspace.style.display = "";
                workspace.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            }
        }

        /* =================================================
           LOAD ANALYZER SAVED RESUMES (IF PICKER EXISTS)
        ================================================= */

        async function loadAnalyzerSavedResumes() {
            if (!savedPicker) return;

            try {
                const result = await request(API.list);
                const resumes =
                    result.resumes ||
                    result.data ||
                    result.items ||
                    [];

                savedPicker.innerHTML = `
                    <option value="">
                        Choose your saved resume...
                    </option>
                `;

                resumes.forEach(resume => {
                    const option = document.createElement("option");
                    option.value = resume.id;
                    option.textContent = resume.title || "Saved Resume";
                    savedPicker.appendChild(option);
                });
            } catch (error) {
                console.warn(
                    "Could not load saved analyzer resumes:",
                    error
                );
            }
        }

        if (savedPicker) {
            loadAnalyzerSavedResumes();

            savedPicker.addEventListener("change", () => {
                if (!savedPicker.value) return;
                clearSelectedFile();
                if (resumeText) {
                    resumeText.value = "";
                }
            });
        }

        /* =================================================
           DATA EXTRACTION & NORMALIZATION HELPERS
        ================================================= */

        function normalizeList(value) {
            if (value === null || value === undefined || value === "") {
                return [];
            }

            if (Array.isArray(value)) {
                return value
                    .map(item => {
                        if (typeof item === "string") {
                            return item.trim();
                        }
                        if (item && typeof item === "object") {
                            return String(
                                firstValue(
                                    item,
                                    [
                                        "text",
                                        "name",
                                        "label",
                                        "skill",
                                        "keyword",
                                        "title",
                                        "description",
                                        "recommendation"
                                    ],
                                    ""
                                ) || JSON.stringify(item)
                            ).trim();
                        }
                        return String(item).trim();
                    })
                    .filter(Boolean);
            }

            if (typeof value === "string") {
                const trimmed = value.trim();
                if (!trimmed) return [];
                if (trimmed.includes("\n")) {
                    return trimmed
                        .split(/\r?\n/)
                        .map(line => line.replace(/^[-•*\d.)\s]+/, "").trim())
                        .filter(Boolean);
                }
                if (trimmed.includes(",")) {
                    return trimmed
                        .split(",")
                        .map(item => item.trim())
                        .filter(Boolean);
                }
                return [trimmed];
            }

            return [];
        }

        function splitFeedbackLines(text) {
            if (!text || typeof text !== "string") return [];
            const lines = text
                .split(/\r?\n/)
                .map(line => line.trim())
                .filter(Boolean);

            if (lines.length > 1) {
                return lines.map(line =>
                    line.replace(/^[-•*\d.)\s]+/, "").trim()
                ).filter(Boolean);
            }

            return [text.trim()];
        }

        function hasValue(value) {
            if (value === null || value === undefined || value === "") {
                return false;
            }
            if (Array.isArray(value)) {
                return value.length > 0;
            }
            if (typeof value === "object") {
                return Object.keys(value).length > 0;
            }
            return true;
        }

        function extractResumeSectionsFromText(rawText) {
            const text = String(rawText || "").trim();
            if (!text) return {};

            const lines = text
                .split(/\r?\n/)
                .map(line => line.trim())
                .filter(Boolean);

            const sectionMatchers = [
                {
                    key: "experience",
                    pattern: /^(work\s+experience|professional\s+experience|experience|employment(\s+history)?|career\s+history|internships?)\b[:\s-]*$/i
                },
                {
                    key: "projects",
                    pattern: /^(projects|key\s+projects|academic\s+projects|personal\s+projects|selected\s+projects)\b[:\s-]*$/i
                },
                {
                    key: "education",
                    pattern: /^(education|academic\s+background|academic\s+qualifications|qualifications)\b[:\s-]*$/i
                },
                {
                    key: "certifications",
                    pattern: /^(certifications?|licenses?(\s+and\s+certifications?)?|courses|training)\b[:\s-]*$/i
                },
                {
                    key: "skills",
                    pattern: /^(skills|technical\s+skills|core\s+competencies|technologies)\b[:\s-]*$/i
                },
                {
                    key: "summary",
                    pattern: /^(summary|professional\s+summary|objective|career\s+objective|profile)\b[:\s-]*$/i
                },
                {
                    key: "other",
                    pattern: /^(achievements?|awards?|languages?|interests?|references?|publications?|volunteer(ing)?)\b[:\s-]*$/i
                }
            ];

            const extracted = {
                experience: [],
                projects: [],
                education: [],
                certifications: [],
                headings: []
            };

            let currentKey = null;

            lines.forEach(line => {
                const matched = sectionMatchers.find(m =>
                    m.pattern.test(line)
                );

                if (matched) {
                    currentKey = matched.key;
                    extracted.headings.push(line.replace(/[:\s-]+$/, ""));
                    return;
                }

                if (
                    currentKey &&
                    Object.prototype.hasOwnProperty.call(extracted, currentKey)
                ) {
                    extracted[currentKey].push(line);
                }
            });

            return {
                experience: extracted.experience.slice(0, 18),
                projects: extracted.projects.slice(0, 18),
                education: extracted.education.slice(0, 14),
                certifications: extracted.certifications.slice(0, 14),
                headings: extracted.headings,
                wordCount: text.split(/\s+/).filter(Boolean).length,
                lineCount: lines.length
            };
        }

        function contentHTML(value, fallback = UNAVAILABLE_TEXT) {
            if (!hasValue(value)) {
                return `<p class="ra-empty-notice">${esc(fallback)}</p>`;
            }

            if (Array.isArray(value)) {
                const items = normalizeList(value);
                if (!items.length) {
                    return `<p class="ra-empty-notice">${esc(fallback)}</p>`;
                }
                return `
                    <ul class="ra-report-list">
                        ${items.map(item => `<li>${esc(item)}</li>`).join("")}
                    </ul>
                `;
            }

            if (typeof value === "object") {
                const entries = Object.entries(value).filter(
                    ([, v]) => v !== null && v !== undefined && v !== ""
                );
                if (!entries.length) {
                    return `<p class="ra-empty-notice">${esc(fallback)}</p>`;
                }

                return `
                    <div class="ra-table-wrap">
                        <table class="ra-table">
                            <thead>
                                <tr>
                                    <th>Metric / Criterion</th>
                                    <th>Result</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${entries.map(([key, val]) => `
                                    <tr>
                                        <td><strong>${esc(formatKeyLabel(key))}</strong></td>
                                        <td>${renderCellValue(val)}</td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    </div>
                `;
            }

            return `
                <p class="ra-prose">
                    ${esc(value).replace(/\n/g, "<br>")}
                </p>
            `;
        }

        function formatKeyLabel(key) {
            return String(key || "")
                .replace(/_/g, " ")
                .replace(/\b\w/g, ch => ch.toUpperCase());
        }

        function renderCellValue(val) {
            if (typeof val === "boolean") {
                return val ? "Yes" : "No";
            }
            if (Array.isArray(val)) {
                return esc(normalizeList(val).join(", ") || "None");
            }
            if (val && typeof val === "object") {
                return esc(JSON.stringify(val));
            }
            return esc(String(val));
        }

        function renderChipsHTML(items, variant = "default", fallback = UNAVAILABLE_TEXT) {
            const list = normalizeList(items);
            if (!list.length) {
                return `<p class="ra-empty-notice">${esc(fallback)}</p>`;
            }

            const variantClass =
                variant === "matched"
                    ? "is-matched"
                    : variant === "missing"
                        ? "is-missing"
                        : "";

            return `
                <div class="ra-chip-list">
                    ${list.map(item => `
                        <span class="ra-chip ${variantClass}">${esc(item)}</span>
                    `).join("")}
                </div>
            `;
        }

        function getScoreValue(analysis, keys) {
            const value = firstValue(analysis, keys, null);
            if (value === null) return null;

            const number = Number(value);
            if (!Number.isFinite(number)) {
                return null;
            }

            return Math.max(0, Math.min(100, Math.round(number)));
        }

        function getScoreColor(score) {
            if (score === null) return "#94A3B8";
            if (score >= 75) return "#059669";
            if (score >= 50) return "#F59E0B";
            return "#DC2626";
        }

        function computeAnalysisContext(analysis) {
            const extracted = extractResumeSectionsFromText(latestExtractedText);

            const actualSkills = firstValue(
                analysis,
                [
                    "actual_skills",
                    "detected_skills",
                    "skills",
                    "identified_skills",
                    "matched_skills"
                ],
                null
            );

            const matchedSkills = firstValue(
                analysis,
                ["matched_skills", "found_skills"],
                null
            );

            const missingSkills = firstValue(
                analysis,
                ["missing_skills", "skill_gaps", "missing_required_skills"],
                null
            );

            const keywordAnalysis =
                analysis.keyword_analysis ||
                analysis.keywords ||
                {};

            const matchedKeywords = firstValue(
                analysis,
                ["matched_keywords", "found_keywords"],
                firstValue(
                    keywordAnalysis,
                    ["matched", "matched_keywords", "found"],
                    null
                )
            );

            const missingKeywords = firstValue(
                analysis,
                ["missing_keywords", "unmatched_keywords"],
                firstValue(
                    keywordAnalysis,
                    ["missing", "missing_keywords", "unmatched"],
                    null
                )
            );

            const matchedSkillsArr = normalizeList(matchedSkills || actualSkills);
            const missingSkillsArr = normalizeList(missingSkills);
            const matchedKwArr = normalizeList(matchedKeywords);
            const missingKwArr = normalizeList(missingKeywords);

            const overallScore = getScoreValue(analysis, [
                "overall_score",
                "overall_resume_score",
                "score",
                "ats_score"
            ]);

            const atsScore = getScoreValue(analysis, [
                "ats_score",
                "ats_compatibility_score",
                "formatting_score",
                "score"
            ]);

            let skillsMatchScore = getScoreValue(analysis, [
                "skills_match_score",
                "skill_match_score",
                "skills_score"
            ]);

            if (
                skillsMatchScore === null &&
                matchedSkills !== null &&
                missingSkills !== null &&
                matchedSkillsArr.length + missingSkillsArr.length > 0
            ) {
                skillsMatchScore = Math.round(
                    (matchedSkillsArr.length /
                        (matchedSkillsArr.length + missingSkillsArr.length)) *
                        100
                );
            }

            let jobMatchScore = getScoreValue(analysis, [
                "job_match_score",
                "job_match",
                "match_score"
            ]);

            const hasJobContext = Boolean(
                latestReportContext.jobDescription ||
                latestReportContext.jobTitle ||
                latestReportContext.companyName
            );

            if (
                jobMatchScore === null &&
                hasJobContext &&
                matchedKeywords !== null &&
                missingKeywords !== null &&
                matchedKwArr.length + missingKwArr.length > 0
            ) {
                jobMatchScore = Math.round(
                    (matchedKwArr.length /
                        (matchedKwArr.length + missingKwArr.length)) *
                        100
                );
            }

            const summary = firstValue(
                analysis,
                [
                    "executive_summary",
                    "summary",
                    "overall_feedback",
                    "feedback",
                    "ai_feedback"
                ],
                null
            );

            const experienceAnalysis = firstValue(
                analysis,
                [
                    "experience_analysis",
                    "experience_evaluation",
                    "experience_feedback",
                    "projects_analysis"
                ],
                null
            );

            const educationAnalysis = firstValue(
                analysis,
                [
                    "education_analysis",
                    "education_evaluation",
                    "qualification_analysis",
                    "certifications_analysis"
                ],
                null
            );

            const formattingAnalysis = firstValue(
                analysis,
                [
                    "formatting_analysis",
                    "format_analysis",
                    "formatting_feedback",
                    "structure_analysis",
                    "formatting"
                ],
                null
            );

            const recommendedFormat = firstValue(
                analysis,
                [
                    "recommended_resume_format",
                    "resume_format_recommendation",
                    "recommended_format"
                ],
                null
            );

            const appliedCompanyAnalysis = firstValue(
                analysis,
                [
                    "applied_company_analysis",
                    "company_analysis",
                    "company_compatibility"
                ],
                null
            );

            const companyRecommendations = firstValue(
                analysis,
                [
                    "company_recommendations",
                    "recommended_companies",
                    "companies"
                ],
                null
            );

            const strengths = firstValue(
                analysis,
                ["strengths", "resume_strengths"],
                null
            );

            const weaknesses = firstValue(
                analysis,
                [
                    "weaknesses",
                    "areas_to_improve",
                    "improvement_areas",
                    "issues"
                ],
                null
            );

            const roadmap = firstValue(
                analysis,
                [
                    "career_improvement_roadmap",
                    "improvement_roadmap",
                    "roadmap",
                    "learning_roadmap"
                ],
                null
            );

            const recommendations = firstValue(
                analysis,
                [
                    "ai_recommendations",
                    "recommendations",
                    "suggestions",
                    "ai_feedback"
                ],
                null
            );

            return {
                analysis,
                extracted,
                scores: {
                    overallScore,
                    atsScore,
                    skillsMatchScore,
                    jobMatchScore
                },
                summary,
                actualSkills,
                matchedSkills,
                missingSkills,
                matchedKeywords,
                missingKeywords,
                experienceAnalysis,
                educationAnalysis,
                formattingAnalysis,
                recommendedFormat,
                appliedCompanyAnalysis,
                companyRecommendations,
                strengths,
                weaknesses,
                roadmap,
                recommendations
            };
        }

        /* =================================================
           TEN INTERACTIVE REPORT SECTIONS
        ================================================= */

        const SECTION_ICONS = {
            overview: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>`,
            skills: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
            keywords: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
            experience: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>`,
            education: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>`,
            formatting: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`,
            company: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M5 21V7l8-4v18"></path><path d="M19 21V11l-6-4"></path></svg>`,
            strengths: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
            roadmap: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>`,
            recommendations: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"></path></svg>`
        };

        const REPORT_SECTIONS = [
            {
                id: "overview",
                title: "Overview",
                description: "Overall ATS evaluation, score summary, and key findings from your resume.",
                icon: SECTION_ICONS.overview,
                hasData: (ctx) =>
                    ctx.scores.overallScore !== null ||
                    ctx.scores.atsScore !== null ||
                    hasValue(ctx.summary),
                render: (ctx) => {
                    const scoreRows = [
                        ["Overall Resume Score", ctx.scores.overallScore !== null ? `${ctx.scores.overallScore} / 100` : "Not Available"],
                        ["ATS Compatibility Score", ctx.scores.atsScore !== null ? `${ctx.scores.atsScore} / 100` : "Not Available"],
                        ["Skills Match Score", ctx.scores.skillsMatchScore !== null ? `${ctx.scores.skillsMatchScore} / 100` : "Not Available"],
                        ["Job Match Score", ctx.scores.jobMatchScore !== null ? `${ctx.scores.jobMatchScore} / 100` : "Not Available"]
                    ];

                    const docMetrics = ctx.extracted.wordCount
                        ? [
                            ["Uploaded File", latestUploadedFileName || "Resume Document"],
                            ["Extracted Word Count", `${ctx.extracted.wordCount} words`],
                            ["Detected Section Headings", ctx.extracted.headings.length ? ctx.extracted.headings.join(", ") : "None explicitly detected"]
                        ]
                        : null;

                    return `
                        <div class="ra-info-card">
                            <h3>Executive Summary</h3>
                            ${contentHTML(ctx.summary, UNAVAILABLE_TEXT)}
                        </div>
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Score Breakdown</h3>
                                <div class="ra-table-wrap">
                                    <table class="ra-table">
                                        <thead>
                                            <tr>
                                                <th>Metric</th>
                                                <th>Score</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${scoreRows.map(([label, val]) => `
                                                <tr>
                                                    <td>${esc(label)}</td>
                                                    <td><strong>${esc(val)}</strong></td>
                                                </tr>
                                            `).join("")}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div class="ra-info-card">
                                <h3>Document Overview</h3>
                                ${docMetrics ? `
                                    <div class="ra-table-wrap">
                                        <table class="ra-table">
                                            <thead>
                                                <tr>
                                                    <th>Attribute</th>
                                                    <th>Extracted Value</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${docMetrics.map(([k, v]) => `
                                                    <tr>
                                                        <td>${esc(k)}</td>
                                                        <td>${esc(v)}</td>
                                                    </tr>
                                                `).join("")}
                                            </tbody>
                                        </table>
                                    </div>
                                ` : `<p class="ra-empty-notice">${esc(UNAVAILABLE_TEXT)}</p>`}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "skills",
                title: "Skills Analysis",
                description: "Detected technical and core skills along with matched and missing skill gaps.",
                icon: SECTION_ICONS.skills,
                hasData: (ctx) =>
                    hasValue(ctx.actualSkills) ||
                    hasValue(ctx.matchedSkills) ||
                    hasValue(ctx.missingSkills),
                render: (ctx) => {
                    const score = ctx.scores.skillsMatchScore;
                    const progressHTML = score !== null ? `
                        <div class="ra-info-card">
                            <h3>Skills Coverage</h3>
                            <div class="ra-metric-bar-row">
                                <div class="ra-metric-bar-head">
                                    <span>Skills Match Score</span>
                                    <span>${score}%</span>
                                </div>
                                <div class="ra-score-bar-track">
                                    <div class="ra-score-bar-fill" style="width:${score}%;background:${getScoreColor(score)};"></div>
                                </div>
                            </div>
                        </div>
                    ` : "";

                    return `
                        ${progressHTML}
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Detected &amp; Matched Skills</h3>
                                <p class="ra-info-card-sub">Skills identified from your uploaded resume content.</p>
                                ${renderChipsHTML(ctx.matchedSkills || ctx.actualSkills, "matched", UNAVAILABLE_TEXT)}
                            </div>
                            <div class="ra-info-card">
                                <h3>Missing Skills</h3>
                                <p class="ra-info-card-sub">Skill gaps identified by the analysis.</p>
                                ${renderChipsHTML(ctx.missingSkills, "missing", UNAVAILABLE_TEXT)}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "keywords",
                title: "Keyword Analysis",
                description: "Comparison of matched keywords and missing target keywords.",
                icon: SECTION_ICONS.keywords,
                hasData: (ctx) =>
                    hasValue(ctx.matchedKeywords) ||
                    hasValue(ctx.missingKeywords),
                render: (ctx) => {
                    const matched = normalizeList(ctx.matchedKeywords);
                    const missing = normalizeList(ctx.missingKeywords);
                    const total = matched.length + missing.length;
                    const pct = total > 0 ? Math.round((matched.length / total) * 100) : null;

                    return `
                        ${pct !== null ? `
                            <div class="ra-info-card">
                                <h3>Keyword Match Summary</h3>
                                <div class="ra-metric-bar-row">
                                    <div class="ra-metric-bar-head">
                                        <span>Matched Keywords (${matched.length} of ${total})</span>
                                        <span>${pct}%</span>
                                    </div>
                                    <div class="ra-score-bar-track">
                                        <div class="ra-score-bar-fill" style="width:${pct}%;background:${getScoreColor(pct)};"></div>
                                    </div>
                                </div>
                            </div>
                        ` : ""}
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Matched Keywords</h3>
                                ${renderChipsHTML(matched, "matched", UNAVAILABLE_TEXT)}
                            </div>
                            <div class="ra-info-card">
                                <h3>Missing Keywords</h3>
                                ${renderChipsHTML(missing, "missing", UNAVAILABLE_TEXT)}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "experience",
                title: "Experience and Projects",
                description: "Evaluation of work history, internships, and project details.",
                icon: SECTION_ICONS.experience,
                hasData: (ctx) =>
                    hasValue(ctx.experienceAnalysis) ||
                    ctx.extracted.experience.length > 0 ||
                    ctx.extracted.projects.length > 0,
                render: (ctx) => {
                    const hasExtractedExp = ctx.extracted.experience.length > 0;
                    const hasExtractedProj = ctx.extracted.projects.length > 0;

                    return `
                        <div class="ra-info-card">
                            <h3>Experience &amp; Project Evaluation</h3>
                            ${contentHTML(ctx.experienceAnalysis, UNAVAILABLE_TEXT)}
                        </div>
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Extracted Experience Content</h3>
                                ${hasExtractedExp
                                    ? contentHTML(ctx.extracted.experience)
                                    : `<p class="ra-empty-notice">${esc(UNAVAILABLE_TEXT)}</p>`}
                            </div>
                            <div class="ra-info-card">
                                <h3>Extracted Projects Content</h3>
                                ${hasExtractedProj
                                    ? contentHTML(ctx.extracted.projects)
                                    : `<p class="ra-empty-notice">${esc(UNAVAILABLE_TEXT)}</p>`}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "education",
                title: "Education and Qualifications",
                description: "Academic degrees, certifications, and formal qualifications.",
                icon: SECTION_ICONS.education,
                hasData: (ctx) =>
                    hasValue(ctx.educationAnalysis) ||
                    ctx.extracted.education.length > 0 ||
                    ctx.extracted.certifications.length > 0,
                render: (ctx) => {
                    return `
                        <div class="ra-info-card">
                            <h3>Education &amp; Qualifications Analysis</h3>
                            ${contentHTML(ctx.educationAnalysis, UNAVAILABLE_TEXT)}
                        </div>
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Extracted Education Details</h3>
                                ${ctx.extracted.education.length
                                    ? contentHTML(ctx.extracted.education)
                                    : `<p class="ra-empty-notice">${esc(UNAVAILABLE_TEXT)}</p>`}
                            </div>
                            <div class="ra-info-card">
                                <h3>Extracted Certifications &amp; Training</h3>
                                ${ctx.extracted.certifications.length
                                    ? contentHTML(ctx.extracted.certifications)
                                    : `<p class="ra-empty-notice">${esc(UNAVAILABLE_TEXT)}</p>`}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "formatting",
                title: "Resume Formatting",
                description: "ATS structure, readability, and resume layout evaluation.",
                icon: SECTION_ICONS.formatting,
                hasData: (ctx) =>
                    hasValue(ctx.formattingAnalysis) ||
                    hasValue(ctx.recommendedFormat),
                render: (ctx) => {
                    const ats = ctx.scores.atsScore;
                    return `
                        ${ats !== null ? `
                            <div class="ra-info-card">
                                <h3>ATS Formatting &amp; Readability Score</h3>
                                <div class="ra-metric-bar-row">
                                    <div class="ra-metric-bar-head">
                                        <span>ATS Compatibility</span>
                                        <span>${ats}%</span>
                                    </div>
                                    <div class="ra-score-bar-track">
                                        <div class="ra-score-bar-fill" style="width:${ats}%;background:${getScoreColor(ats)};"></div>
                                    </div>
                                </div>
                            </div>
                        ` : ""}
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Formatting &amp; Structure Feedback</h3>
                                ${contentHTML(ctx.formattingAnalysis, UNAVAILABLE_TEXT)}
                            </div>
                            <div class="ra-info-card">
                                <h3>Recommended Resume Format</h3>
                                ${contentHTML(ctx.recommendedFormat, UNAVAILABLE_TEXT)}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "company",
                title: "Company Compatibility",
                description: "Company-specific alignment when job description or company details are available.",
                icon: SECTION_ICONS.company,
                hasData: (ctx) =>
                    hasValue(ctx.appliedCompanyAnalysis) ||
                    hasValue(ctx.companyRecommendations),
                render: (ctx) => {
                    return `
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Company Compatibility Assessment</h3>
                                ${contentHTML(ctx.appliedCompanyAnalysis, UNAVAILABLE_TEXT)}
                            </div>
                            <div class="ra-info-card">
                                <h3>Compatibility Insights</h3>
                                ${contentHTML(ctx.companyRecommendations, UNAVAILABLE_TEXT)}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "strengths",
                title: "Strengths and Weaknesses",
                description: "Core resume strengths alongside areas that require improvement.",
                icon: SECTION_ICONS.strengths,
                hasData: (ctx) =>
                    hasValue(ctx.strengths) ||
                    hasValue(ctx.weaknesses),
                render: (ctx) => {
                    return `
                        <div class="ra-detail-grid">
                            <div class="ra-info-card">
                                <h3>Resume Strengths</h3>
                                ${contentHTML(ctx.strengths, UNAVAILABLE_TEXT)}
                            </div>
                            <div class="ra-info-card">
                                <h3>Areas to Improve</h3>
                                ${contentHTML(ctx.weaknesses, UNAVAILABLE_TEXT)}
                            </div>
                        </div>
                    `;
                }
            },
            {
                id: "roadmap",
                title: "Career Improvement Roadmap",
                description: "Practical step-by-step actions to strengthen your career profile.",
                icon: SECTION_ICONS.roadmap,
                hasData: (ctx) => hasValue(ctx.roadmap),
                render: (ctx) => {
                    return `
                        <div class="ra-info-card">
                            <h3>Career Improvement Roadmap</h3>
                            ${contentHTML(ctx.roadmap, UNAVAILABLE_TEXT)}
                        </div>
                    `;
                }
            },
            {
                id: "recommendations",
                title: "Final Recommendations",
                description: "Prioritized, actionable recommendations to optimize your resume for ATS.",
                icon: SECTION_ICONS.recommendations,
                hasData: (ctx) => hasValue(ctx.recommendations),
                render: (ctx) => {
                    const recs = typeof ctx.recommendations === "string"
                        ? splitFeedbackLines(ctx.recommendations)
                        : ctx.recommendations;

                    return `
                        <div class="ra-info-card">
                            <h3>Prioritized Resume Recommendations</h3>
                            ${contentHTML(recs, UNAVAILABLE_TEXT)}
                        </div>
                    `;
                }
            }
        ];

        /* =================================================
           RENDER SCORE CARD HELPER
        ================================================= */

        function applyScoreCard(
            fragment,
            valueId,
            ringSelector,
            ringTextId,
            barId,
            scoreValue
        ) {
            const valueEl = $(`#${valueId}`, fragment);
            const ringEl = $(ringSelector, fragment);
            const ringTextEl = $(`#${ringTextId}`, fragment);
            const barEl = $(`#${barId}`, fragment);

            if (scoreValue === null) {
                if (valueEl) {
                    valueEl.textContent = "Not Available";
                    valueEl.classList.add("is-unavailable");
                }
                if (ringEl) {
                    ringEl.style.background =
                        "conic-gradient(#CBD5E1 0deg, #E8F0FE 0deg)";
                }
                if (ringTextEl) {
                    ringTextEl.textContent = "N/A";
                }
                if (barEl) {
                    barEl.style.width = "0%";
                    barEl.style.background = "#CBD5E1";
                }
                return;
            }

            const color = getScoreColor(scoreValue);

            if (valueEl) {
                valueEl.textContent = `${scoreValue}/100`;
                valueEl.classList.remove("is-unavailable");
            }
            if (ringEl) {
                ringEl.style.background =
                    `conic-gradient(${color} ${scoreValue * 3.6}deg, #E8F0FE 0deg)`;
            }
            if (ringTextEl) {
                ringTextEl.textContent = `${scoreValue}%`;
            }
            if (barEl) {
                barEl.style.width = `${scoreValue}%`;
                barEl.style.background = color;
            }
        }

        /* =================================================
           DASHBOARD & SECTION NAVIGATION
        ================================================= */

        function showDashboardView() {
            const dashboardView = $("#analysisDashboardView", resultsSection);
            const sectionView = $("#analysisSectionView", resultsSection);

            activeSectionIndex = null;

            if (sectionView) {
                sectionView.hidden = true;
            }

            if (dashboardView) {
                dashboardView.hidden = false;
            }

            resultsSection?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

        function openReportSection(index) {
            if (!latestAnalysisResult) return;

            const safeIndex = Math.max(
                0,
                Math.min(REPORT_SECTIONS.length - 1, index)
            );
            activeSectionIndex = safeIndex;

            const section = REPORT_SECTIONS[safeIndex];
            const ctx = computeAnalysisContext(latestAnalysisResult);

            const dashboardView = $("#analysisDashboardView", resultsSection);
            const sectionView = $("#analysisSectionView", resultsSection);
            const stepIndicator = $("#sectionStepIndicator", resultsSection);
            const viewTitle = $("#sectionViewTitle", resultsSection);
            const viewDesc = $("#sectionViewDesc", resultsSection);
            const progressFill = $("#sectionViewProgressBar", resultsSection);
            const bodyEl = $("#analysisSectionBody", resultsSection);
            const prevBtn = $("#sectionPrevBtn", resultsSection);
            const nextBtn = $("#sectionNextBtn", resultsSection);

            if (dashboardView) {
                dashboardView.hidden = true;
            }

            if (sectionView) {
                sectionView.hidden = false;
            }

            const stepNumber = safeIndex + 1;
            const total = REPORT_SECTIONS.length;

            if (stepIndicator) {
                stepIndicator.innerHTML =
                    `Step ${stepNumber} of ${total} <span class="ra-step-pill-accent">– ${esc(section.title)}</span>`;
            }

            if (viewTitle) {
                viewTitle.textContent = section.title;
            }

            if (viewDesc) {
                viewDesc.textContent = section.description;
            }

            if (progressFill) {
                progressFill.style.width = `${(stepNumber / total) * 100}%`;
            }

            if (bodyEl) {
                bodyEl.innerHTML = section.render(ctx);
            }

            if (prevBtn) {
                prevBtn.disabled = safeIndex === 0;
            }

            if (nextBtn) {
                nextBtn.disabled = safeIndex === total - 1;
            }

            resultsSection?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

        /* =================================================
           RENDER ANALYSIS DASHBOARD
        ================================================= */

        function renderAnalysisResult(result, container) {
            if (!container) return;

            const analysis =
                result.analysis ||
                result.result ||
                result.data ||
                result;

            latestAnalysisResult = analysis;

            const template = $("#analyzerResultsTemplate");
            if (!template) return;

            const fragment = template.content.cloneNode(true);
            const ctx = computeAnalysisContext(analysis);

            const subtitle = $("#analysisReportSubtitle", fragment);
            if (subtitle) {
                const details = [
                    latestUploadedFileName ? `File: ${latestUploadedFileName}` : "",
                    latestReportContext.jobTitle || "",
                    latestReportContext.companyName || ""
                ].filter(Boolean);

                subtitle.textContent = details.length
                    ? details.join(" · ")
                    : "Detailed evaluation based on your uploaded resume.";
            }

            applyScoreCard(
                fragment,
                "overallScore",
                '[data-score="overall"]',
                "overallScoreRingText",
                "overallScoreBar",
                ctx.scores.overallScore
            );

            applyScoreCard(
                fragment,
                "atsScore",
                '[data-score="ats"]',
                "atsScoreRingText",
                "atsScoreBar",
                ctx.scores.atsScore
            );

            applyScoreCard(
                fragment,
                "skillsMatchScore",
                '[data-score="skills"]',
                "skillsScoreRingText",
                "skillsMatchScoreBar",
                ctx.scores.skillsMatchScore
            );

            applyScoreCard(
                fragment,
                "jobMatchScore",
                '[data-score="job"]',
                "jobScoreRingText",
                "jobMatchScoreBar",
                ctx.scores.jobMatchScore
            );

            const overallLabel = $("#overallScoreLabel", fragment);
            if (overallLabel) {
                overallLabel.textContent =
                    ctx.scores.overallScore !== null
                        ? "Based on backend resume evaluation"
                        : "Score not provided by backend";
            }

            const navGrid = $("#analysisNavGrid", fragment);
            if (navGrid) {
                navGrid.innerHTML = REPORT_SECTIONS.map((section, idx) => {
                    const available = section.hasData(ctx);
                    return `
                        <div
                            class="ra-nav-card"
                            role="button"
                            tabindex="0"
                            data-report-section-index="${idx}"
                        >
                            <div>
                                <div class="ra-nav-card-head">
                                    <div class="ra-nav-card-icon" aria-hidden="true">
                                        ${section.icon}
                                    </div>
                                    <span class="ra-nav-step-badge">
                                        Step ${idx + 1} of ${REPORT_SECTIONS.length}
                                    </span>
                                </div>
                                <h4>${esc(section.title)}</h4>
                                <p>${esc(section.description)}</p>
                            </div>
                            <div class="ra-nav-card-foot">
                                <span class="ra-nav-data-pill ${available ? "" : "is-empty"}">
                                    ${available ? "Data Available" : "Limited Data"}
                                </span>
                                <button
                                    type="button"
                                    class="ra-view-details-btn"
                                    data-report-section-index="${idx}"
                                >
                                    View Details →
                                </button>
                            </div>
                        </div>
                    `;
                }).join("");

                $$("[data-report-section-index]", navGrid).forEach(card => {
                    card.addEventListener("click", event => {
                        event.stopPropagation();
                        const idx = Number(card.dataset.reportSectionIndex);
                        openReportSection(idx);
                    });

                    if (card.classList.contains("ra-nav-card")) {
                        card.addEventListener("keydown", event => {
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                const idx = Number(card.dataset.reportSectionIndex);
                                openReportSection(idx);
                            }
                        });
                    }
                });
            }

            $("#downloadAnalysisReport", fragment)?.addEventListener(
                "click",
                downloadAnalysisReport
            );
            $("#footerDownloadReportBtn", fragment)?.addEventListener(
                "click",
                downloadAnalysisReport
            );

            $("#reanalyzeResumeBtn", fragment)?.addEventListener(
                "click",
                () => resetAnalyzerToInitial(true)
            );
            $("#footerAnalyzeAnotherBtn", fragment)?.addEventListener(
                "click",
                () => resetAnalyzerToInitial(true)
            );

            $("#returnToAnalyzerBtn", fragment)?.addEventListener(
                "click",
                () => resetAnalyzerToInitial(true)
            );

            $("#sectionTopBackBtn", fragment)?.addEventListener(
                "click",
                showDashboardView
            );
            $("#sectionBackToDashboardBtn", fragment)?.addEventListener(
                "click",
                showDashboardView
            );

            $("#sectionPrevBtn", fragment)?.addEventListener("click", () => {
                if (activeSectionIndex !== null && activeSectionIndex > 0) {
                    openReportSection(activeSectionIndex - 1);
                }
            });

            $("#sectionNextBtn", fragment)?.addEventListener("click", () => {
                if (
                    activeSectionIndex !== null &&
                    activeSectionIndex < REPORT_SECTIONS.length - 1
                ) {
                    openReportSection(activeSectionIndex + 1);
                }
            });

            container.innerHTML = "";
            container.appendChild(fragment);
            container.hidden = false;
            container.style.display = "block";

            if (loadingSection) {
                loadingSection.hidden = true;
                loadingSection.style.display = "none";
            }

            if (workspace) {
                workspace.hidden = true;
                workspace.style.display = "none";
            }

            container.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }

        /* =================================================
           DOWNLOAD ANALYSIS REPORT (FULL ACTUAL DATA)
        ================================================= */

        function buildPrintableReportHTML() {
            const ctx = computeAnalysisContext(latestAnalysisResult);
            const fmt = (val) => val !== null ? `${val} / 100` : "Not Available";

            return `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <title>ResumeIQ - ATS Analysis Report</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            color: #1F2A44;
                            margin: 32px auto;
                            max-width: 900px;
                            padding: 0 20px;
                            line-height: 1.6;
                        }
                        h1, h2, h3 {
                            color: #1F2A44;
                        }
                        .ra-print-header {
                            border-bottom: 2px solid #1F2A44;
                            padding-bottom: 14px;
                            margin-bottom: 24px;
                        }
                        .ra-print-scores {
                            display: grid;
                            grid-template-columns: repeat(4, 1fr);
                            gap: 12px;
                            margin-bottom: 24px;
                        }
                        .ra-print-score-box {
                            border: 1px solid #CBD5E1;
                            border-radius: 10px;
                            padding: 12px;
                            background: #F8FAFC;
                        }
                        .ra-print-score-box strong {
                            display: block;
                            font-size: 20px;
                            margin-top: 6px;
                        }
                        .ra-print-section {
                            border: 1px solid #E2E8F0;
                            border-radius: 10px;
                            padding: 16px 20px;
                            margin-bottom: 16px;
                            page-break-inside: avoid;
                        }
                        .ra-print-section h2 {
                            margin-top: 0;
                            font-size: 17px;
                            border-bottom: 1px solid #E8F0FE;
                            padding-bottom: 8px;
                        }
                        .ra-chip-list {
                            display: flex;
                            flex-wrap: wrap;
                            gap: 6px;
                        }
                        .ra-chip {
                            padding: 4px 10px;
                            border-radius: 999px;
                            background: #E8F0FE;
                            font-size: 12px;
                        }
                        .ra-table {
                            width: 100%;
                            border-collapse: collapse;
                            font-size: 13px;
                        }
                        .ra-table th, .ra-table td {
                            border: 1px solid #E2E8F0;
                            padding: 8px;
                            text-align: left;
                        }
                        .ra-empty-notice {
                            color: #64748B;
                            font-style: italic;
                        }
                    </style>
                </head>
                <body>
                    <div class="ra-print-header">
                        <h1>ResumeIQ — ATS Analysis Report</h1>
                        <p>${esc(latestUploadedFileName ? `Document: ${latestUploadedFileName}` : "Resume Analysis")}</p>
                    </div>
                    <div class="ra-print-scores">
                        <div class="ra-print-score-box">
                            <span>Overall Score</span>
                            <strong>${esc(fmt(ctx.scores.overallScore))}</strong>
                        </div>
                        <div class="ra-print-score-box">
                            <span>ATS Compatibility</span>
                            <strong>${esc(fmt(ctx.scores.atsScore))}</strong>
                        </div>
                        <div class="ra-print-score-box">
                            <span>Skills Match</span>
                            <strong>${esc(fmt(ctx.scores.skillsMatchScore))}</strong>
                        </div>
                        <div class="ra-print-score-box">
                            <span>Job Match</span>
                            <strong>${esc(fmt(ctx.scores.jobMatchScore))}</strong>
                        </div>
                    </div>
                    ${REPORT_SECTIONS.map((section, idx) => `
                        <div class="ra-print-section">
                            <h2>${idx + 1}. ${esc(section.title)}</h2>
                            ${section.render(ctx)}
                        </div>
                    `).join("")}
                </body>
                </html>
            `;
        }

        function downloadAnalysisReport() {
            if (!latestAnalysisResult) {
                toast("Analysis report is not available yet.", "error");
                return;
            }

            const html = buildPrintableReportHTML();
            const printWindow = window.open("", "_blank");

            if (printWindow) {
                printWindow.document.write(html);
                printWindow.document.close();
                printWindow.onload = function () {
                    printWindow.print();
                };
                return;
            }

            // Fallback download if browser blocks pop-ups
            const blob = new Blob([html], { type: "text/html;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "ResumeIQ_Analysis_Report.html";
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        /* =================================================
           SUBMIT RESUME FOR ANALYSIS
        ================================================= */

        analyzerForm.addEventListener("submit", async event => {
            event.preventDefault();

            const file = fileInput?.files?.[0] || selectedUploadFile || null;
            const selectedResumeId = savedPicker?.value || "";
            const pastedText = resumeText?.value.trim() || "";

            if (!file && !selectedResumeId && pastedText.length < 30) {
                const msg = "Please upload a PDF, DOC, or DOCX resume before analyzing.";
                setUploadStatusMessage(msg, true);
                toast(msg, "error");
                return;
            }

            if (file) {
                const validationError = validateSelectedFile(file);
                if (validationError) {
                    setUploadStatusMessage(validationError, true);
                    toast(validationError, "error");
                    return;
                }
            }

            setUploadStatusMessage("");

            if (analyzeButton) {
                analyzeButton.disabled = true;
                analyzeButton.dataset.originalText = analyzeButton.textContent;
                analyzeButton.textContent = "Analyzing...";
            }

            startAnalysisAnimation();

            try {
                let resumeId = selectedResumeId;
                let directResumeText = pastedText;

                /* -----------------------------------------
                   STAGE 1 & 2: UPLOAD & EXTRACT RESUME
                ----------------------------------------- */

                if (file) {
                    latestUploadedFileName = file.name;

                    const formData = new FormData();
                    formData.append("file", file);

                    const uploadResult = await request(API.upload, {
                        method: "POST",
                        body: formData
                    });

                    resumeId =
                        uploadResult.resume_id ||
                        uploadResult.id ||
                        uploadResult.resume?.id;

                    directResumeText = uploadResult.text || "";

                    if (!resumeId && !directResumeText) {
                        throw new Error(
                            "The uploaded resume could not be processed."
                        );
                    }

                    updateProcessingStep(2);
                    updateProgress(35);
                }

                latestExtractedText = directResumeText || "";

                /* -----------------------------------------
                   STAGE 3 - 5: RUN BACKEND ANALYSIS
                ----------------------------------------- */

                const jobDescription =
                    getValue("jobDesc") ||
                    getValue("job_description");
                const companyName = getValue("companyName");
                const jobTitle = getValue("jobTitle");
                const jobLocation = getValue("jobLocation");
                const preferredIndustry = getValue("preferredIndustry");
                const preferredCompanies = getValue("preferredCompanies");

                latestReportContext = {
                    jobDescription,
                    companyName,
                    jobTitle
                };

                const payload = {
                    resume_id: resumeId || null,
                    id: resumeId || null,
                    text: directResumeText || "",
                    job_description: jobDescription,
                    company_name: companyName,
                    job_title: jobTitle,
                    job_location: jobLocation,
                    preferred_industry: preferredIndustry,
                    preferred_companies: preferredCompanies
                };

                beginBackendAnalyzeProgress();

                const analysisResult = await request(API.analyze, {
                    method: "POST",
                    body: JSON.stringify(payload)
                });

                completeAnalysisAnimation();

                setTimeout(() => {
                    renderAnalysisResult(analysisResult, resultsSection);
                    toast("Resume analysis completed successfully.", "success");
                }, 350);

            } catch (error) {
                showAnalysisError();
                setUploadStatusMessage(error.message, true);
                toast(error.message, "error");

            } finally {
                if (analyzeButton) {
                    analyzeButton.disabled = false;
                    analyzeButton.innerHTML =
                        '<span class="ra-analyze-accent">✦</span> Analyze Resume';
                }
            }
        });

        /* =================================================
           INITIALIZE ANALYZER
        ================================================= */

        if (loadingSection) {
            loadingSection.hidden = true;
            loadingSection.style.display = "none";
        }

        if (resultsSection) {
            resultsSection.hidden = true;
            resultsSection.style.display = "none";
        }

        if (workspace) {
            workspace.hidden = false;
            workspace.style.display = "";
        }

        window.ResumeIQAnalyzer = {
            loadSavedResumes: loadAnalyzerSavedResumes,
            startAnimation: startAnalysisAnimation,
            stopAnimation: stopAnalysisAnimation,
            renderResult: renderAnalysisResult,
            openSection: openReportSection,
            showDashboard: showDashboardView,
            resetAnalyzer: resetAnalyzerToInitial
        };
    }

    /* =====================================================
       GENERAL INITIALIZATION
    ===================================================== */

    document.addEventListener("DOMContentLoaded", () => {

        const preview = $("#preview");

        if (preview && !preview.innerHTML.trim()) {

            preview.innerHTML = `

                <div style="
                    padding:35px;
                    text-align:center;
                    color:#94A3B8;
                ">

                    Your resume preview will appear here.

                </div>

            `;
        }

    });

})();