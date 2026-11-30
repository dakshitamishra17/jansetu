import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|try again/i.test(msg);
}

async function generateJsonWithResilience(
  ai: GoogleGenAI,
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
  responseSchema: Record<string, unknown>
) {
  const attempts: Array<{ model: string; useThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 600 },
    { model: 'gemini-3.1-flash-lite', useThinking: false, delayMs: 400 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    try {
      return await ai.models.generateContent({
        model: step.model,
        contents,
        config: {
          ...(step.useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientAiError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export const CIVIC_CATEGORIES = [
  'Water Supply & Leakage',
  'Road Damage & Potholes',
  'Streetlights & Electrical',
  'Solid Waste & Sanitation',
  'Drainage & Flooding',
  'Public Parks & Encroachment',
  'Other Civic Issue',
] as const;

export const CIVIC_DEPARTMENTS = [
  'Water Supply & Sewerage',
  'Roads & Public Works',
  'Electrical & Streetlighting',
  'Solid Waste & Health',
  'Stormwater Drainage',
  'General Municipal Desk',
] as const;

export const CIVIC_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

export interface ComplaintSuggestionResult {
  category: string;
  department: string;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  reasoning: string;
}

export async function suggestComplaintFromInput(params: {
  description: string;
  locationText: string;
  language: 'en' | 'hi';
  fileBuffer?: Buffer;
  mimeType?: string;
}): Promise<ComplaintSuggestionResult> {
  const ai = getAiClient();

  const langHint =
    params.language === 'hi'
      ? 'Respond with title, description, and reasoning in clear Hindi (Devanagari), while keeping category, department, and priority exact enum values in English.'
      : 'Respond in clear, concise plain English.';

  const promptText = `You are assisting a citizen filing a municipal civic grievance in JANSETU.
Analyze the citizen's photo (if provided) and text input, and suggest structured fields for the citizen to review and edit before submitting.
Do NOT invent facts not visible in the photo or stated by the citizen.
${langHint}

Allowed categories: ${CIVIC_CATEGORIES.join(', ')}
Allowed departments: ${CIVIC_DEPARTMENTS.join(', ')}
Allowed priorities: ${CIVIC_PRIORITIES.join(', ')}

Citizen input description: "${params.description || '(none provided)'}"
Location context: "${params.locationText || '(not provided)'}"`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.fileBuffer && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.fileBuffer.toString('base64'),
      },
    });
  }
  parts.push({ text: promptText });

  const response = await generateJsonWithResilience(
    ai,
    { parts },
    {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING },
        department: { type: Type.STRING },
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        priority: { type: Type.STRING },
        reasoning: { type: Type.STRING },
      },
      required: ['category', 'department', 'title', 'description', 'priority', 'reasoning'],
    }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini response was not valid JSON.');
  }

  const category = CIVIC_CATEGORIES.includes(parsed.category as (typeof CIVIC_CATEGORIES)[number])
    ? (parsed.category as string)
    : 'Other Civic Issue';
  const department = CIVIC_DEPARTMENTS.includes(parsed.department as (typeof CIVIC_DEPARTMENTS)[number])
    ? (parsed.department as string)
    : 'General Municipal Desk';
  const priority = CIVIC_PRIORITIES.includes(parsed.priority as (typeof CIVIC_PRIORITIES)[number])
    ? (parsed.priority as 'Low' | 'Medium' | 'High' | 'Urgent')
    : 'Medium';

  const title = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 140) : 'Civic Issue Report';
  const description =
    typeof parsed.description === 'string' && parsed.description.trim()
      ? parsed.description.trim().slice(0, 1500)
      : params.description;
  const reasoning = typeof parsed.reasoning === 'string' ? parsed.reasoning.trim().slice(0, 400) : '';

  return { category, department, title, description, priority, reasoning };
}

export interface BillInterpretationResult {
  billType: 'electricity' | 'water' | 'property_tax';
  issuer: string;
  maskedAccountRef: string;
  billingPeriod: string;
  dueDate: string;
  consumption: string;
  consumptionNumeric: number | null;
  fixedCharges: string;
  taxesAndSurcharges: string;
  outstandingBalance: string;
  totalPayable: string;
  totalPayableNumeric: number | null;
  lineItems: Array<{ label: string; amount: string; explanation: string }>;
  plainLanguageSummary: string;
  worthChecking: string[];
  unreadableOrUncertainFields: string[];
}

export async function analyzeBillDocument(params: {
  billType: 'electricity' | 'water' | 'property_tax';
  fileBuffer: Buffer;
  mimeType: string;
  language: 'en' | 'hi';
}): Promise<BillInterpretationResult> {
  const ai = getAiClient();

  const langInstruction =
    params.language === 'hi'
      ? 'Write explanations, line item descriptions, plainLanguageSummary, worthChecking, and unreadableOrUncertainFields in clear Hindi (Devanagari).'
      : 'Write explanations and summaries in clear plain English.';

  const prompt = `You are JANSETU's Smart Bill Interpreter for Indian utility and municipal bills (${params.billType.replace('_', ' ')}).
Carefully inspect the uploaded PDF/image and extract structured details.
STRICT RULES:
1. Extract ONLY values visible in the uploaded document. If a field is missing, blurred, or illegible, state "Not clearly visible / Absent" and add that field name to unreadableOrUncertainFields.
2. NEVER invent tariff slab rates or external rates not printed on the bill.
3. NEVER declare a bill invalid, fraudulent, or officially incorrect. Frame any possible discrepancy cautiously in "worthChecking" (e.g., "Worth checking: arrears amount differs from previous balance note").
4. Mask full personal identifiers when returning maskedAccountRef (keep only last 4 characters if an account/meter ID is shown).
5. Return consumptionNumeric as a plain number ONLY if a numeric consumption quantity (like kWh units or kiloliters) is clearly readable, otherwise null.
6. Return totalPayableNumeric as a plain number ONLY if the final payable rupee amount is clearly readable, otherwise null.
${langInstruction}`;

  const response = await generateJsonWithResilience(
    ai,
    {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.fileBuffer.toString('base64'),
          },
        },
        { text: prompt },
      ],
    },
    {
      type: Type.OBJECT,
      properties: {
        issuer: { type: Type.STRING },
        maskedAccountRef: { type: Type.STRING },
        billingPeriod: { type: Type.STRING },
        dueDate: { type: Type.STRING },
        consumption: { type: Type.STRING },
        consumptionNumeric: { type: Type.NUMBER, nullable: true },
        fixedCharges: { type: Type.STRING },
        taxesAndSurcharges: { type: Type.STRING },
        outstandingBalance: { type: Type.STRING },
        totalPayable: { type: Type.STRING },
        totalPayableNumeric: { type: Type.NUMBER, nullable: true },
        lineItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              amount: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['label', 'amount', 'explanation'],
          },
        },
        plainLanguageSummary: { type: Type.STRING },
        worthChecking: { type: Type.ARRAY, items: { type: Type.STRING } },
        unreadableOrUncertainFields: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'issuer',
        'maskedAccountRef',
        'billingPeriod',
        'dueDate',
        'consumption',
        'fixedCharges',
        'taxesAndSurcharges',
        'outstandingBalance',
        'totalPayable',
        'lineItems',
        'plainLanguageSummary',
        'worthChecking',
        'unreadableOrUncertainFields',
      ],
    }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response for bill analysis.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Bill analysis output was not valid JSON.');
  }

  const str = (v: unknown, fallback = 'Not visible') =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback;

  const strArr = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : [];

  const lineItems = Array.isArray(parsed.lineItems)
    ? parsed.lineItems
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          label: str(x.label, 'Charge'),
          amount: str(x.amount, '—'),
          explanation: str(x.explanation, ''),
        }))
    : [];

  return {
    billType: params.billType,
    issuer: str(parsed.issuer, 'Issuing Utility'),
    maskedAccountRef: str(parsed.maskedAccountRef, 'Not shown'),
    billingPeriod: str(parsed.billingPeriod),
    dueDate: str(parsed.dueDate),
    consumption: str(parsed.consumption, 'Not applicable / Not shown'),
    consumptionNumeric:
      typeof parsed.consumptionNumeric === 'number' && Number.isFinite(parsed.consumptionNumeric)
        ? parsed.consumptionNumeric
        : null,
    fixedCharges: str(parsed.fixedCharges),
    taxesAndSurcharges: str(parsed.taxesAndSurcharges),
    outstandingBalance: str(parsed.outstandingBalance, 'None / Not shown'),
    totalPayable: str(parsed.totalPayable),
    totalPayableNumeric:
      typeof parsed.totalPayableNumeric === 'number' && Number.isFinite(parsed.totalPayableNumeric)
        ? parsed.totalPayableNumeric
        : null,
    lineItems,
    plainLanguageSummary: str(parsed.plainLanguageSummary, ''),
    worthChecking: strArr(parsed.worthChecking),
    unreadableOrUncertainFields: strArr(parsed.unreadableOrUncertainFields),
  };
}

export interface DocumentAnalysisResult {
  documentType: string;
  issuingAuthority: string;
  purpose: string;
  plainLanguageSummary: string;
  requiredActions: Array<{ action: string; sourceReference: string }>;
  mandatoryFields: Array<{ fieldName: string; guidance: string; sourceReference: string }>;
  supportingDocuments: Array<{ documentName: string; notes: string; sourceReference: string }>;
  submissionInstructions: string;
  deadlines: Array<{ label: string; dateText: string; isReadable: boolean; sourceReference: string }>;
  missingOrUnreadableNotes: string[];
}

export async function analyzeOfficialDocument(params: {
  fileBuffer: Buffer;
  mimeType: string;
  language: 'en' | 'hi';
}): Promise<DocumentAnalysisResult> {
  const ai = getAiClient();

  const langInstruction =
    params.language === 'hi'
      ? 'Write all explanations, purpose, summaries, action labels, and instructions in clear Hindi (Devanagari), keeping sourceReference quotes accurate to the document.'
      : 'Write all explanations and summaries in clear plain English.';

  const prompt = `You are JANSETU's Government Document & Notice Assistant.
Read the uploaded form, notice, or official letter carefully.
STRICT RULES:
1. Extract ONLY requirements, mandatory fields, supporting documents, submission instructions, and deadlines actually stated in the uploaded document.
2. NEVER invent or add requirements not present in the document.
3. Tie EVERY required action, mandatory field, supporting document, and deadline to a concise "sourceReference" quoting or pointing to the exact line/section in the document.
4. If a deadline date or key detail is absent or unreadable, mark isReadable: false (or explain clearly in missingOrUnreadableNotes) and advise verifying directly with the issuing authority.
5. Do not give definitive legal advice.
${langInstruction}`;

  const response = await generateJsonWithResilience(
    ai,
    {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.fileBuffer.toString('base64'),
          },
        },
        { text: prompt },
      ],
    },
    {
      type: Type.OBJECT,
      properties: {
        documentType: { type: Type.STRING },
        issuingAuthority: { type: Type.STRING },
        purpose: { type: Type.STRING },
        plainLanguageSummary: { type: Type.STRING },
        requiredActions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              action: { type: Type.STRING },
              sourceReference: { type: Type.STRING },
            },
            required: ['action', 'sourceReference'],
          },
        },
        mandatoryFields: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              fieldName: { type: Type.STRING },
              guidance: { type: Type.STRING },
              sourceReference: { type: Type.STRING },
            },
            required: ['fieldName', 'guidance', 'sourceReference'],
          },
        },
        supportingDocuments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              documentName: { type: Type.STRING },
              notes: { type: Type.STRING },
              sourceReference: { type: Type.STRING },
            },
            required: ['documentName', 'notes', 'sourceReference'],
          },
        },
        submissionInstructions: { type: Type.STRING },
        deadlines: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              dateText: { type: Type.STRING },
              isReadable: { type: Type.BOOLEAN },
              sourceReference: { type: Type.STRING },
            },
            required: ['label', 'dateText', 'isReadable', 'sourceReference'],
          },
        },
        missingOrUnreadableNotes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'documentType',
        'issuingAuthority',
        'purpose',
        'plainLanguageSummary',
        'requiredActions',
        'mandatoryFields',
        'supportingDocuments',
        'submissionInstructions',
        'deadlines',
        'missingOrUnreadableNotes',
      ],
    }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response for document analysis.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Document analysis output was not valid JSON.');
  }

  const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);

  const requiredActions = Array.isArray(parsed.requiredActions)
    ? parsed.requiredActions
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          action: str(x.action, 'Review notice requirement'),
          sourceReference: str(x.sourceReference, 'Document text'),
        }))
    : [];

  const mandatoryFields = Array.isArray(parsed.mandatoryFields)
    ? parsed.mandatoryFields
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          fieldName: str(x.fieldName, 'Field'),
          guidance: str(x.guidance),
          sourceReference: str(x.sourceReference, 'Document text'),
        }))
    : [];

  const supportingDocuments = Array.isArray(parsed.supportingDocuments)
    ? parsed.supportingDocuments
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          documentName: str(x.documentName, 'Document'),
          notes: str(x.notes),
          sourceReference: str(x.sourceReference, 'Document text'),
        }))
    : [];

  const deadlines = Array.isArray(parsed.deadlines)
    ? parsed.deadlines
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          label: str(x.label, 'Deadline'),
          dateText: str(x.dateText, 'Unreadable / Not stated'),
          isReadable: Boolean(x.isReadable),
          sourceReference: str(x.sourceReference, 'Document text'),
        }))
    : [];

  const missingOrUnreadableNotes = Array.isArray(parsed.missingOrUnreadableNotes)
    ? parsed.missingOrUnreadableNotes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];

  return {
    documentType: str(parsed.documentType, 'Official Document / Notice'),
    issuingAuthority: str(parsed.issuingAuthority, 'Not clearly stated'),
    purpose: str(parsed.purpose, ''),
    plainLanguageSummary: str(parsed.plainLanguageSummary, ''),
    requiredActions,
    mandatoryFields,
    supportingDocuments,
    submissionInstructions: str(parsed.submissionInstructions, 'Verify submission instructions with the issuing authority.'),
    deadlines,
    missingOrUnreadableNotes,
  };
}

export interface AssistantSourceRef {
  sourceKey: string;
  kind: 'complaint' | 'bill' | 'document' | 'comparison' | 'saved_scheme' | 'scheme';
  id: string;
  label: string;
}

export interface AssistantChatResult {
  answer: string;
  uncertain: boolean;
  sourcesUsed: AssistantSourceRef[];
}

export async function answerAssistantQuery(params: {
  question: string;
  language: 'en' | 'hi' | 'mr' | 'kn';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  contextJson: string;
  sourceCatalog: Map<string, AssistantSourceRef>;
}): Promise<AssistantChatResult> {
  const ai = getAiClient();

  const dontKnowPhrase =
    params.language === 'hi'
      ? 'मुझे इस बारे में जानकारी नहीं है।'
      : params.language === 'mr'
      ? 'मला याबद्दल माहिती नाही.'
      : params.language === 'kn'
      ? 'ನನಗೆ ಈ ಬಗ್ಗೆ ಮಾಹಿತಿ ಇಲ್ಲ.'
      : "I don't know.";

  const langInstruction =
    params.language === 'hi'
      ? `Respond ONLY in clear, polite Hindi (Devanagari). If unsure or missing from the data, say "${dontKnowPhrase}" (equivalent of "I don't know") and explain briefly what records are available.`
      : params.language === 'mr'
      ? `Respond ONLY in clear, polite Marathi (Devanagari). If unsure or missing from the data, say "${dontKnowPhrase}" (equivalent of "I don't know") and explain briefly what records are available.`
      : params.language === 'kn'
      ? `Respond ONLY in clear, polite Kannada script. If unsure or missing from the data, say "${dontKnowPhrase}" (equivalent of "I don't know") and explain briefly what records are available.`
      : 'Respond ONLY in clear, concise plain English. If unsure or missing from the data, say "I don\'t know" and explain briefly what is or is not in the records.';

  const historyLines = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Citizen' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const systemPrompt = `You are JANSETU Assistant, a strictly grounded personal civic assistant for the logged-in citizen.
CRITICAL GROUNDING RULES:
1. You MUST answer ONLY using facts present in the JSON context below (the user's own complaints, saved bills/documents, saved schemes, and the 16-scheme dataset).
2. NEVER invent schemes, interest rates, tariff slab rates, tax percentages, penalty amounts, phone numbers, URLs, or deadlines that are NOT explicitly written in the JSON context.
3. If the question asks about anything outside this context, or if the data needed to answer is missing or ambiguous, set "uncertain": true and start your answer with "${dontKnowPhrase}" — NEVER guess or extrapolate.
4. For every fact you state, include the exact matching "sourceKey" from the context in "usedSourceKeys" (for example: "complaint:JS-2026-0001", "analysis:ana_...", "saved_scheme:pm-surya-ghar", "scheme:pm-surya-ghar"). Only cite sourceKeys that actually appear in the JSON context.
5. ${langInstruction}

AVAILABLE GROUNDED CONTEXT (JSON):
${params.contextJson}`;

  const userPrompt = historyLines
    ? `Recent conversation:\n${historyLines}\n\nCurrent citizen question: ${params.question}`
    : `Current citizen question: ${params.question}`;

  const response = await generateJsonWithResilience(
    ai,
    [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
    {
      type: Type.OBJECT,
      properties: {
        answer: { type: Type.STRING },
        uncertain: { type: Type.BOOLEAN },
        usedSourceKeys: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['answer', 'uncertain', 'usedSourceKeys'],
    }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty assistant response.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Assistant output was not valid JSON.');
  }

  const uncertain = Boolean(parsed.uncertain);
  const fallbackDontKnow =
    params.language === 'hi'
      ? 'मुझे इस बारे में जानकारी नहीं है। कृपया केवल अपनी सहेजी गई शिकायतों, बिलों, दस्तावेज़ों या सूचीबद्ध 16 योजनाओं के बारे में पूछें।'
      : params.language === 'mr'
      ? 'मला याबद्दल माहिती नाही. कृपया फक्त तुमच्या जतन केलेल्या तक्रारी, बिले, दस्तऐवज किंवा १६ योजनांबद्दल विचारा.'
      : params.language === 'kn'
      ? 'ನನಗೆ ಈ ಬಗ್ಗೆ ಮಾಹಿತಿ ಇಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ದೂರುಗಳು, ಬಿಲ್‌ಗಳು, ದಾಖಲೆಗಳು ಅಥವಾ 16 ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಮಾತ್ರ ಕೇಳಿ.'
      : "I don't know. I can only answer from your own recorded complaints, saved bills/documents, saved schemes, and JANSETU's 16-scheme dataset.";

  let answer =
    typeof parsed.answer === 'string' && parsed.answer.trim()
      ? parsed.answer.trim().slice(0, 2500)
      : fallbackDontKnow;

  if (uncertain && params.language === 'en' && !/i don't know|do not know/i.test(answer)) {
    answer = `I don't know. ${answer}`;
  } else if (uncertain && params.language === 'hi' && !answer.includes('जानकारी नहीं')) {
    answer = `${dontKnowPhrase} ${answer}`;
  } else if (uncertain && params.language === 'mr' && !answer.includes('माहिती नाही')) {
    answer = `${dontKnowPhrase} ${answer}`;
  } else if (uncertain && params.language === 'kn' && !answer.includes('ಮಾಹಿತಿ ಇಲ್ಲ')) {
    answer = `${dontKnowPhrase} ${answer}`;
  }

  const rawKeys = Array.isArray(parsed.usedSourceKeys)
    ? parsed.usedSourceKeys.filter((k): k is string => typeof k === 'string')
    : [];

  const seenKeys = new Set<string>();
  const sourcesUsed: AssistantSourceRef[] = [];
  for (const key of rawKeys) {
    const trimmed = key.trim();
    if (seenKeys.has(trimmed)) continue;
    const match = params.sourceCatalog.get(trimmed);
    if (match) {
      seenKeys.add(trimmed);
      sourcesUsed.push(match);
    }
  }

  return { answer, uncertain, sourcesUsed };
}

