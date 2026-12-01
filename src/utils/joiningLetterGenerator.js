// Utility for generating Appointment / Joining Letter HTML & default rules matching the official company template

export const DEFAULT_DESIGNATIONS = [
    'Helper',
    'Surveyor',
    'Senior Surveyor',
    'Junior Engineer',
    'Site Engineer',
    'Civil Engineer',
    'CAD Draftsman',
    'Supervisor',
    'Project Manager',
    'Lab Technician',
    'Driver',
    'Accountant',
    'Office Assistant',
];

const DESIGNATION_RESPONSIBILITY_TEMPLATES = {
    helper: (designation) =>
        `You will be appointed as a ${designation} and will be responsible for assisting surveyors in site surveys, carrying and handling surveying equipment, helping with point marking and measurements, maintaining equipment properly, and performing other site-related duties assigned by the company. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`,
    surveyor: (designation) =>
        `You will be appointed as a ${designation} and will be responsible for conducting accurate land and engineering surveys, operating surveying instruments such as Total Station, Auto Level, and DGPS, recording and verifying field data, coordinating with site engineers and clients, and ensuring proper care of equipment. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`,
    'senior surveyor': (designation) =>
        `You will be appointed as a ${designation} and will be responsible for leading site survey operations, verifying survey measurements and drawings, guiding junior surveyors and helpers, coordinating with clients and project managers, and maintaining equipment accuracy. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`,
    engineer: (designation) =>
        `You will be appointed as a ${designation} and will be responsible for executing site engineering and survey works, reviewing technical drawings and layouts, supervising site progress and quality standards, coordinating with clients and team members, and submitting timely progress reports. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`,
    draftsman: (designation) =>
        `You will be appointed as a ${designation} and will be responsible for preparing accurate CAD drawings, survey maps, contour plans, and technical layouts from field data, maintaining drawing revisions and project records, and coordinating with surveyors and engineers. You are expected to perform your duties sincerely, responsibly, and professionally while following all company guidelines.`,
    driver: (designation) =>
        `You will be appointed as a ${designation} and will be responsible for safe and timely transportation of staff, surveying equipment, and materials to designated project sites, maintaining vehicle cleanliness, logbooks, and routine servicing checks, and adhering strictly to traffic and safety rules. You are expected to perform your duties sincerely and responsibly.`,
};

export const getDefaultResponsibilitiesText = (designation) => {
    const clean = (designation || '').trim();
    if (!clean) {
        return `You will be responsible for carrying out all duties, operational tasks, and site or office responsibilities assigned by the company from time to time. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`;
    }
    const key = clean.toLowerCase();
    if (DESIGNATION_RESPONSIBILITY_TEMPLATES[key]) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES[key](clean);
    }
    if (key.includes('helper')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES.helper(clean);
    }
    if (key.includes('senior') && key.includes('survey')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES['senior surveyor'](clean);
    }
    if (key.includes('survey')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES.surveyor(clean);
    }
    if (key.includes('draft')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES.draftsman(clean);
    }
    if (key.includes('engineer')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES.engineer(clean);
    }
    if (key.includes('driver')) {
        return DESIGNATION_RESPONSIBILITY_TEMPLATES.driver(clean);
    }
    return `You will be appointed as a ${clean} and will be responsible for carrying out all duties, operational tasks, and site or office responsibilities assigned by the company from time to time. You are expected to perform your duties sincerely, responsibly, and professionally while following all safety instructions.`;
};

export const numberToIndianRupeesWords = (amount) => {
    const num = Math.round(Number(amount) || 0);
    if (num <= 0) return 'Rupees Zero Only';

    const ones = [
        '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
        'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const twoDigits = (n) => {
        if (n === 0) return '';
        if (n < 20) return ones[n];
        const t = Math.floor(n / 10);
        const o = n % 10;
        return `${tens[t]}${o ? ' ' + ones[o] : ''}`;
    };

    const threeDigits = (n) => {
        const h = Math.floor(n / 100);
        const rem = n % 100;
        let res = '';
        if (h > 0) res += `${ones[h]} Hundred`;
        if (rem > 0) res += `${res ? ' ' : ''}${twoDigits(rem)}`;
        return res;
    };

    const crore = Math.floor(num / 10000000);
    const lakh = Math.floor((num % 10000000) / 100000);
    const thousand = Math.floor((num % 100000) / 1000);
    const rest = num % 1000;

    const parts = [];
    if (crore > 0) parts.push(`${twoDigits(crore) || threeDigits(crore)} Crore`);
    if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest > 0) parts.push(threeDigits(rest));

    return `Rupees ${parts.join(' ').trim()} Only`;
};

export const formatIndianSalary = (amount) => {
    const num = Math.round(Number(amount) || 0);
    return `₹${num.toLocaleString('en-IN')}/-`;
};

export const buildSalaryDescription = (salary) => {
    const num = Number(salary) || 0;
    const formatted = formatIndianSalary(num);
    const inWords = numberToIndianRupeesWords(num);
    return `Your monthly salary will be ${formatted} (${inWords}), subject to applicable statutory deductions, if any.`;
};

export const formatLetterDate = (dateStr) => {
    if (!dateStr) {
        const d = new Date();
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (isNaN(parsed.getTime())) return String(dateStr);
    return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const getSalutationName = (name, gender) => {
    const clean = (name || '').trim();
    if (!clean) return 'Mr. Employee Name';
    if (/^(mr\.?|mrs\.?|ms\.?|miss|dr\.?|shri|smt\.?)\s+/i.test(clean)) {
        return clean;
    }
    const prefix = (gender || '').toLowerCase() === 'female' ? 'Ms.' : 'Mr.';
    return `${prefix} ${clean}`;
};

export const buildDefaultRuleDescription = (ruleId, { designation, salary, companyName }) => {
    const cleanDesig = (designation || '').trim();
    const cleanCompany = (companyName || 'UNIQUE ENGINEERING').trim();
    switch (ruleId) {
        case 'designation_responsibilities':
            return getDefaultResponsibilitiesText(cleanDesig);
        case 'salary':
            return buildSalaryDescription(salary);
        case 'working_hours':
            return `You must follow the company's working hours, attendance procedures, safety instructions, and applicable company rules and policies.`;
        case 'food_expenses':
            return `The employee shall bear their own food and meal expenses. The company will not be responsible for paying or reimbursing these expenses unless otherwise agreed in writing.`;
        case 'resignation_notice':
            return `If you wish to resign from your position, you must submit a written resignation letter at least 30 days before your intended last working day. You are expected to continue performing your assigned duties during the notice period, unless otherwise agreed in writing, subject to applicable employment laws.`;
        case 'confidentiality':
            return `You must maintain the confidentiality of all company records, survey data, drawings, technical information, and client details during and after your employment.`;
        case 'leave_policies':
            return `Leave and holidays will be governed by the company's applicable policies and relevant employment laws.\nYou are expected to comply with the company's rules, safety requirements, and lawful instructions.`;
        case 'probation':
            return `You will be on a probation period of 3 months from the effective date of joining at ${cleanCompany}. Upon satisfactory completion of the probation period, your employment will be confirmed as per company policy.`;
        case 'safety_equipment':
            return `You shall handle all company surveying instruments, tools, safety gear, and vehicles with utmost care. Any loss or damage caused due to negligence will be handled in accordance with company policy.`;
        case 'site_transfer':
            return `Depending on project and operational requirements, ${cleanCompany} reserves the right to depute or transfer you to any project site, branch, or client location.`;
        case 'code_of_conduct':
            return `You are expected to maintain discipline, punctuality, honesty, and respectful conduct toward seniors, colleagues, and clients at all times during your service.`;
        case 'medical_verification':
            return `Your appointment is subject to verification of your submitted identity/KYC documents and maintaining physical and medical fitness required for assigned site duties.`;
        default:
            return '';
    }
};

export const createDefaultJoiningLetterRules = ({ designation = '', salary = 0, companyName = 'UNIQUE ENGINEERING' } = {}) => {
    const ctx = { designation, salary, companyName };
    return [
        {
            id: 'designation_responsibilities',
            title: 'Designation and Responsibilities',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('designation_responsibilities', ctx),
        },
        {
            id: 'salary',
            title: 'Salary',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('salary', ctx),
        },
        {
            id: 'working_hours',
            title: 'Working Hours and Conduct',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('working_hours', ctx),
        },
        {
            id: 'food_expenses',
            title: 'Food and Personal Expenses',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('food_expenses', ctx),
        },
        {
            id: 'resignation_notice',
            title: 'Resignation and Notice Period',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('resignation_notice', ctx),
        },
        {
            id: 'confidentiality',
            title: 'Confidentiality',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('confidentiality', ctx),
        },
        {
            id: 'leave_policies',
            title: 'Leave and Company Policies',
            enabled: true,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('leave_policies', ctx),
        },
        {
            id: 'probation',
            title: 'Probation Period',
            enabled: false,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('probation', ctx),
        },
        {
            id: 'safety_equipment',
            title: 'Safety and Equipment Care',
            enabled: false,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('safety_equipment', ctx),
        },
        {
            id: 'site_transfer',
            title: 'Site Deployment and Transfer',
            enabled: false,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('site_transfer', ctx),
        },
        {
            id: 'code_of_conduct',
            title: 'Code of Conduct and Discipline',
            enabled: false,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('code_of_conduct', ctx),
        },
        {
            id: 'medical_verification',
            title: 'Document Verification and Fitness',
            enabled: false,
            isCustom: false,
            isCustomDescription: false,
            description: buildDefaultRuleDescription('medical_verification', ctx),
        },
    ];
};

const escapeHtml = (str) =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const formatMultilineHtml = (str) => escapeHtml(str).replace(/\n/g, '<br/>');

export const FIXED_JOINING_HEADER_IMAGE = '/joining-letter-header.png';
export const FIXED_JOINING_STAMP_IMAGE = '/joining-letter-stamp.png';

export const buildJoiningLetterMarkup = ({
    company = null,
    companyNameOverride = '',
    fixedHeaderDataUrl = '',
    fixedStampDataUrl = '',
    letterDate = '',
    effectiveDate = '',
    recipientName = '',
    designation = 'Helper',
    subject = '',
    openingParagraph = '',
    closingParagraph = '',
    rules = [],
    signatoryName = '',
    signatoryDesignation = '',
    separateAcceptancePage = true,
} = {}) => {
    const companyName = (company?.companyName || companyNameOverride || 'UNIQUE ENGINEERING').trim();
    const companyUpper = companyName.toUpperCase();

    const formattedLetterDate = formatLetterDate(letterDate);
    const formattedEffectiveDate = formatLetterDate(effectiveDate || letterDate);
    const cleanDesignation = (designation || '').trim();
    const cleanRecipient = (recipientName || 'Mr. Employee Name').trim();
    const defaultSubject = cleanDesignation
        ? `Appointment for the Position of ${cleanDesignation}.`
        : `Appointment Letter.`;
    const cleanSubject = (subject || defaultSubject).trim();
    const defaultOpening = cleanDesignation
        ? `We are pleased to appoint you as a ${cleanDesignation} at ${companyUpper}, effective from ${formattedEffectiveDate}, subject to the following terms and conditions.`
        : `We are pleased to appoint you at ${companyUpper}, effective from ${formattedEffectiveDate}, subject to the following terms and conditions.`;
    const cleanOpening = (openingParagraph || defaultOpening).trim();
    const cleanClosing = (
        closingParagraph ||
        `We welcome you to ${companyUpper} and look forward to your contribution to the growth and success of our organization. We wish you a successful career with us.`
    ).trim();

    const enabledRules = (rules || []).filter((r) => r && r.enabled);
    const shouldForceNewPageForAcceptance = Boolean(separateAcceptancePage) && enabledRules.length <= 7;

    const headerSrc = fixedHeaderDataUrl || FIXED_JOINING_HEADER_IMAGE;
    const stampSrc = fixedStampDataUrl || FIXED_JOINING_STAMP_IMAGE;

    const headerHtml = `<div class="jl-fixed-header-wrap"><img src="${headerSrc}" alt="Company Letterhead" class="jl-fixed-header-img" /></div>`;
    const stampHtml = `<img src="${stampSrc}" alt="Company Seal" class="jl-fixed-stamp-img" />`;

    const rulesHtml = enabledRules
        .map(
            (rule, index) => `
            <div class="jl-rule-block${index === enabledRules.length - 1 ? ' jl-rule-last' : ''}">
                <div class="jl-rule-title">${index + 1}. ${escapeHtml(rule.title)}</div>
                <div class="${index === 0 ? 'jl-rule-desc jl-rule-desc-first' : 'jl-rule-desc'}">${formatMultilineHtml(rule.description)}</div>
            </div>`
        )
        .join('');

    const authSigLine = '__________________________________________';
    const nameValue = signatoryName.trim();
    const desigValue = signatoryDesignation.trim();

    const nameLineHtml = nameValue
        ? `<span style="display:inline-block; min-width:340px; border-bottom:1px solid #000; padding:0 4px;">${escapeHtml(nameValue)}</span>`
        : '_________________________________________________________';

    const desigLineHtml = desigValue
        ? `<span style="display:inline-block; min-width:310px; border-bottom:1px solid #000; padding:0 4px;">${escapeHtml(desigValue)}</span>`
        : '__________________________________________________';

    const css = `
        .jl-doc {
            font-family: Calibri, 'Segoe UI', Arial, sans-serif;
            font-size: 14.5px;
            line-height: 1.42;
            color: #000000;
            background: #ffffff;
            padding: 4px 20px 8px 20px;
            box-sizing: border-box;
            width: 100%;
        }
        .jl-doc * {
            box-sizing: border-box;
        }
        .jl-fixed-header-wrap {
            width: 100%;
            margin: 0 0 6px 0;
            text-align: center;
        }
        .jl-fixed-header-img {
            width: 100%;
            height: auto;
            display: block;
            object-fit: contain;
        }
        .jl-date-row {
            text-align: right;
            margin-top: 6px;
            margin-bottom: 2px;
            padding-right: 4px;
            font-size: 14.5px;
        }
        .jl-to-label {
            font-weight: 700;
            margin-top: 2px;
            margin-bottom: 12px;
        }
        .jl-recipient-name {
            font-weight: 700;
            margin-left: 16px;
            margin-bottom: 4px;
        }
        .jl-subject-line {
            font-weight: 700;
            margin-bottom: 7px;
        }
        .jl-salutation {
            margin-bottom: 5px;
        }
        .jl-opening-para {
            margin-bottom: 12px;
        }
        .jl-rule-block {
            margin-bottom: 10px;
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .jl-rule-last {
            margin-bottom: 4px;
        }
        .jl-rule-title {
            font-weight: 700;
            margin-bottom: 2px;
        }
        .jl-rule-desc {
            margin-left: 18px;
            text-align: left;
        }
        .jl-rule-desc-first {
            margin-left: 0;
        }
        .jl-closing-para {
            margin-top: 3px;
            margin-bottom: 8px;
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .jl-page-two-section {
            padding-top: 12px;
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .jl-page-two-break {
            page-break-before: always;
            break-before: page;
            padding-top: 4px;
        }
        .jl-sig-row {
            margin-top: 5px;
            line-height: 1.65;
        }
        .jl-seal-row {
            margin-top: 6px;
            display: flex;
            align-items: flex-end;
            padding-bottom: 2px;
        }
        .jl-fixed-stamp-img {
            height: 56px;
            width: auto;
            object-fit: contain;
            display: inline-block;
            vertical-align: bottom;
            margin-left: 10px;
            margin-bottom: -2px;
        }
        .jl-acceptance-divider {
            border: none;
            border-top: 1px solid #000000;
            margin: 4px 0 32px 0;
        }
        .jl-acceptance-title {
            text-align: center;
            font-weight: 700;
            font-size: 14.5px;
            text-transform: uppercase;
            margin-bottom: 4px;
        }
        .jl-acceptance-body {
            line-height: 1.85;
        }
        .jl-acceptance-sig {
            margin-top: 6px;
            line-height: 1.85;
        }
    `;

    const bodyHtml = `
        <div class="jl-doc">
            <div class="jl-page-one-section">
                ${headerHtml}

                <div class="jl-date-row"><b>Date:</b> ${escapeHtml(formattedLetterDate)}</div>

                <div class="jl-to-label">To:</div>
                <div class="jl-recipient-name">${escapeHtml(cleanRecipient)}</div>
                <div class="jl-subject-line">Subject: ${escapeHtml(cleanSubject)}</div>
                <div class="jl-salutation">Dear ${escapeHtml(cleanRecipient)},</div>
                <div class="jl-opening-para">${formatMultilineHtml(cleanOpening)}</div>

                <div class="jl-rules-container">
                    ${rulesHtml}
                </div>

                <div class="jl-closing-para">${formatMultilineHtml(cleanClosing)}</div>
            </div>

            <div class="jl-page-two-section${shouldForceNewPageForAcceptance ? ' jl-page-two-break' : ''}">
                <div>Yours sincerely,</div>
                <div style="font-weight: 700; margin-top: 2px;">For ${escapeHtml(companyUpper)}</div>

                <div class="jl-sig-row">
                    <div>Authorized Signatory: ${authSigLine}</div>
                    <div>Name: ${nameLineHtml}</div>
                    <div>Designation: ${desigLineHtml}</div>
                </div>

                <div class="jl-seal-row">
                    <div>
                        Signature &amp; Company Seal: ________________
                        ${stampHtml}
                    </div>
                </div>

                <hr class="jl-acceptance-divider" />

                <div class="jl-acceptance-title">EMPLOYEE ACCEPTANCE</div>
                <div class="jl-acceptance-body">
                    I, ${escapeHtml(cleanRecipient)}, confirm that I have read and understood the terms and conditions stated in this letter
                    <br/>
                    and agree to abide by them.
                </div>
                <div class="jl-acceptance-sig">
                    <div>Employee Signature: ___________________________________________</div>
                    <div>Date: _________________________________________________________</div>
                </div>
            </div>
        </div>
    `;

    return { css, bodyHtml, cleanRecipient };
};

export const generateJoiningLetterHtml = (config = {}) => {
    const { css, bodyHtml, cleanRecipient } = buildJoiningLetterMarkup(config);
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Joining Letter - ${escapeHtml(cleanRecipient)}</title>
<style>
    @page {
        size: A4 portrait;
        margin: 10mm 14mm 11mm 14mm;
    }
    body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }
    ${css}
    @media print {
        .jl-doc {
            padding: 0;
        }
    }
</style>
</head>
<body>
    ${bodyHtml}
</body>
</html>`;
};
