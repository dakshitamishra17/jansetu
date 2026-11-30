import { jsPDF } from 'jspdf';
import { computeSlaState } from '../../shared/civicSla';
import type { EligibilityEvaluation } from '../../shared/schemeRules';
import type {
  BillInterpretationResult,
  ChecklistItem,
  CitizenTimelineEvent,
  ComplaintRecord,
  DocumentAnalysisResult,
  Language,
  SavedSchemeChecklistItem,
  SchemeItem,
} from '../types';

interface PdfBlock {
  text: string;
  size?: number;
  bold?: boolean;
  color?: string;
  gapAfter?: number;
}

function hasNonLatin1(blocks: PdfBlock[]): boolean {
  return blocks.some((b) => /[^\x00-\xff]/.test(b.text));
}

function sanitizeAsciiText(value: string): string {
  return value.replaceAll('₹', 'Rs. ').replaceAll('—', '-').replaceAll('·', '|');
}

function renderViaCanvasPdf(blocks: PdfBlock[], filename: string) {
  const PAGE_W = 1190;
  const PAGE_H = 1684;
  const MARGIN_X = 88;
  const TOP_Y = 92;
  const BOTTOM_Y = PAGE_H - 92;
  const MAX_W = PAGE_W - MARGIN_X * 2;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pages: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.fillStyle = '#1b4332';
    ctx.fillRect(MARGIN_X, 56, MAX_W, 4);
    pages.push(canvas);
    return { canvas, ctx };
  };

  let { ctx } = createPage();
  let y = TOP_Y;

  const wrapParagraph = (text: string, font: string): string[] => {
    ctx.font = font;
    const lines: string[] = [];
    for (const rawLine of text.split('\n')) {
      const words = rawLine.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        continue;
      }
      let current = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const candidate = `${current} ${words[i]}`;
        if (ctx.measureText(candidate).width <= MAX_W) {
          current = candidate;
        } else {
          lines.push(current);
          current = words[i];
        }
      }
      lines.push(current);
    }
    return lines;
  };

  for (const block of blocks) {
    const pxSize = Math.round((block.size ?? 10) * 2.1);
    const lineHeight = Math.round(pxSize * 1.42);
    const font = `${block.bold ? '700' : '400'} ${pxSize}px "Noto Sans Devanagari", "Noto Sans", system-ui, -apple-system, sans-serif`;
    const wrapped = wrapParagraph(block.text, font);

    for (const line of wrapped) {
      if (y + lineHeight > BOTTOM_Y) {
        const next = createPage();
        ctx = next.ctx;
        y = TOP_Y;
      }
      ctx.font = font;
      ctx.fillStyle = block.color || '#1f2937';
      ctx.fillText(line, MARGIN_X, y);
      y += lineHeight;
    }
    y += Math.round((block.gapAfter ?? 5) * 2);
  }

  pages.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 595.28, 841.89);
  });

  doc.save(filename);
}

function renderVectorPdf(blocks: PdfBlock[], filename: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = 507;
  let y = 52;

  doc.setDrawColor(27, 67, 50);
  doc.setLineWidth(1.5);
  doc.line(margin, 34, margin + maxWidth, 34);

  for (const block of blocks) {
    const size = block.size ?? 10;
    doc.setFont('helvetica', block.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    if (block.color === '#1b4332') {
      doc.setTextColor(27, 67, 50);
    } else if (block.color === '#991b1b') {
      doc.setTextColor(153, 27, 27);
    } else {
      doc.setTextColor(31, 41, 55);
    }

    const wrapped = doc.splitTextToSize(sanitizeAsciiText(block.text), maxWidth) as string[];
    for (const line of wrapped) {
      if (y > 780) {
        doc.addPage();
        y = 52;
      }
      doc.text(line, margin, y);
      y += size + 5;
    }
    y += block.gapAfter ?? 5;
  }

  doc.save(filename);
}

function saveBlocksAsPdf(blocks: PdfBlock[], filename: string) {
  if (hasNonLatin1(blocks) && typeof document !== 'undefined') {
    renderViaCanvasPdf(blocks, filename);
  } else {
    renderVectorPdf(blocks, filename);
  }
}

export function downloadComplaintPdf(
  complaint: ComplaintRecord,
  timeline: CitizenTimelineEvent[],
  lang: Language
) {
  const sla = computeSlaState({
    createdAt: complaint.createdAt,
    category: complaint.category,
    department: complaint.department,
    status: complaint.status,
    slaHours: complaint.slaHours,
    slaDeadlineAt: complaint.slaDeadlineAt,
    escalatedTo: complaint.escalatedTo,
  });

  const blocks: PdfBlock[] = [
    {
      text:
        lang === 'hi'
          ? 'जनसेतु (JANSETU) - नागरिक शिकायत सारांश (प्रोटोटाइप)'
          : 'JANSETU - Civic Grievance Summary (Prototype)',
      size: 14,
      bold: true,
      color: '#1b4332',
      gapAfter: 8,
    },
    {
      text: `${lang === 'hi' ? 'संदर्भ संख्या' : 'Prototype Reference'}: #${complaint.referenceNo} | ${
        lang === 'hi' ? 'स्थिति' : 'Status'
      }: ${complaint.status}`,
      size: 10.5,
      bold: true,
    },
    {
      text: `${lang === 'hi' ? 'शीर्षक' : 'Title'}: ${complaint.title}`,
      size: 11,
      bold: true,
    },
    {
      text: `${lang === 'hi' ? 'श्रेणी' : 'Category'}: ${complaint.category} | ${
        lang === 'hi' ? 'विभाग' : 'Department'
      }: ${complaint.department}`,
      size: 9.5,
    },
    {
      text: `${lang === 'hi' ? 'प्राथमिकता' : 'Priority'}: ${complaint.priority} | ${
        lang === 'hi' ? 'नागरिक समर्थन' : 'Citizen Supporters'
      }: ${complaint.upvotesCount ?? 0}`,
      size: 9.5,
    },
    {
      text: `${lang === 'hi' ? 'SLA समय-सीमा' : 'SLA Target'}: ${sla.slaHours}h (${
        lang === 'hi' ? sla.countdownLabelHi : sla.countdownLabelEn
      })`,
      size: 9.5,
      bold: sla.isOverdue,
      color: sla.isOverdue ? '#991b1b' : '#1f2937',
    },
    {
      text: `${lang === 'hi' ? 'स्थान' : 'Location'}: ${
        complaint.locationText || complaint.generalArea
      }`,
      size: 9.5,
    },
    {
      text: lang === 'hi' ? 'विवरण:' : 'Description:',
      size: 11,
      bold: true,
      color: '#1b4332',
    },
    {
      text: complaint.description,
      size: 10,
      gapAfter: 8,
    },
  ];

  if (complaint.resolutionNotes) {
    blocks.push({
      text: lang === 'hi' ? 'आधिकारिक समाधान टिप्पणी:' : 'Public Resolution Notes:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    blocks.push({ text: complaint.resolutionNotes, size: 10, gapAfter: 8 });
  }

  if (timeline.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'स्थिति समयरेखा:' : 'Status Timeline:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const evt of timeline) {
      const when = new Date(evt.createdAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN');
      blocks.push({
        text: `- [${evt.status}] ${when}${evt.publicNote ? ` — ${evt.publicNote}` : ''}`,
        size: 9.5,
      });
    }
  }

  blocks.push({
    text:
      lang === 'hi'
        ? 'प्रोटोटाइप सूचना: यह संदर्भ संख्या जनसेतु प्रोटोटाइप ट्रैकिंग के लिए है, आधिकारिक नगरपालिका शिकायत संख्या नहीं।'
        : 'Prototype Notice: Reference numbers (JS-2026-XXXX) are for JANSETU prototype tracking only, not official municipal records.',
    size: 8.5,
    gapAfter: 2,
  });

  saveBlocksAsPdf(blocks, `jansetu-complaint-${complaint.referenceNo}.pdf`);
}

export function downloadBillAnalysisPdf(result: BillInterpretationResult, lang: Language) {
  const blocks: PdfBlock[] = [
    {
      text:
        lang === 'hi'
          ? 'जनसेतु (JANSETU) - स्मार्ट बिल व्याख्या रिपोर्ट (प्रोटोटाइप)'
          : 'JANSETU - Smart Bill Interpreter Report (Prototype)',
      size: 14,
      bold: true,
      color: '#1b4332',
      gapAfter: 6,
    },
    {
      text:
        lang === 'hi'
          ? 'AI सुझाव, उपयोग से पहले सत्यापित करें (AI suggestion, verify before use)'
          : 'AI suggestion, verify before use',
      size: 9.5,
      bold: true,
      color: '#991b1b',
      gapAfter: 6,
    },
    {
      text: `${lang === 'hi' ? 'जारीकर्ता' : 'Issuer'}: ${result.issuer} | ${
        lang === 'hi' ? 'श्रेणी' : 'Category'
      }: ${result.billType}`,
      size: 10,
      bold: true,
    },
    {
      text: `${lang === 'hi' ? 'खाता संदर्भ' : 'Account Ref'}: ${result.maskedAccountRef} | ${
        lang === 'hi' ? 'अवधि' : 'Period'
      }: ${result.billingPeriod} | ${lang === 'hi' ? 'देय तिथि' : 'Due Date'}: ${result.dueDate}`,
      size: 9.5,
    },
    {
      text: `${lang === 'hi' ? 'कुल देय' : 'Total Payable'}: ${result.totalPayable} | ${
        lang === 'hi' ? 'खपत' : 'Consumption'
      }: ${result.consumption}`,
      size: 10,
      bold: true,
    },
    {
      text: `${lang === 'hi' ? 'निर्धारित शुल्क' : 'Fixed Charges'}: ${result.fixedCharges} | ${
        lang === 'hi' ? 'कर व अधिभार' : 'Taxes & Surcharges'
      }: ${result.taxesAndSurcharges} | ${lang === 'hi' ? 'बकाया' : 'Balance'}: ${
        result.outstandingBalance
      }`,
      size: 9.5,
      gapAfter: 6,
    },
    {
      text: lang === 'hi' ? 'सरल भाषा सारांश:' : 'Plain-Language Summary:',
      size: 11,
      bold: true,
      color: '#1b4332',
    },
    { text: result.plainLanguageSummary, size: 10, gapAfter: 6 },
  ];

  if (result.lineItems.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'प्रमुख शुल्क विवरण:' : 'Line Items:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const item of result.lineItems) {
      blocks.push({
        text: `- ${item.label}: ${item.amount}${item.explanation ? ` (${item.explanation})` : ''}`,
        size: 9.5,
      });
    }
  }

  if (result.worthChecking.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'जांचने योग्य बिंदु:' : 'Worth Checking:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const w of result.worthChecking) blocks.push({ text: `- ${w}`, size: 9.5 });
  }

  if (result.unreadableOrUncertainFields.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'अपठनीय या अनिश्चित फ़ील्ड:' : 'Unreadable or Uncertain Fields:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const u of result.unreadableOrUncertainFields) blocks.push({ text: `- ${u}`, size: 9.5 });
  }

  blocks.push({
    text:
      lang === 'hi'
        ? 'अस्वीकरण: जनसेतु केवल सरल भाषा में व्याख्या प्रदान करता है और आधिकारिक टैरिफ या बिल की वैधता तय नहीं करता।'
        : 'Disclaimer: AI suggestion, verify before use. JANSETU provides informational interpretation only and does not adjudicate official utility bills.',
    size: 8.5,
  });

  saveBlocksAsPdf(blocks, `jansetu-bill-${result.billType}-${Date.now()}.pdf`);
}

export function downloadDocumentChecklistPdf(params: {
  title: string;
  issuer: string;
  purpose?: string;
  plainLanguageSummary?: string;
  deadlines: Array<{ label: string; dateText: string; isReadable?: boolean; sourceReference?: string }>;
  checklist: ChecklistItem[];
  submissionInstructions?: string;
  missingOrUnreadableNotes?: string[];
  rawAnalysis?: DocumentAnalysisResult | null;
  lang: Language;
}) {
  const {
    title,
    issuer,
    purpose,
    plainLanguageSummary,
    deadlines,
    checklist,
    submissionInstructions,
    missingOrUnreadableNotes = [],
    lang,
  } = params;

  const blocks: PdfBlock[] = [
    {
      text:
        lang === 'hi'
          ? 'जनसेतु (JANSETU) - दस्तावेज़ एवं चेकलिस्ट सारांश (प्रोटोटाइप)'
          : 'JANSETU - Document & Checklist Summary (Prototype)',
      size: 14,
      bold: true,
      color: '#1b4332',
      gapAfter: 6,
    },
    {
      text:
        lang === 'hi'
          ? 'AI सुझाव, उपयोग से पहले सत्यापित करें (AI suggestion, verify before use)'
          : 'AI suggestion, verify before use',
      size: 9.5,
      bold: true,
      color: '#991b1b',
      gapAfter: 6,
    },
    { text: `${issuer}`, size: 10, bold: true },
    { text: `${title}`, size: 12, bold: true, color: '#1b4332' },
  ];

  if (purpose) blocks.push({ text: purpose, size: 9.5 });
  if (plainLanguageSummary) {
    blocks.push({
      text: lang === 'hi' ? 'सरल भाषा सारांश:' : 'Plain-Language Summary:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    blocks.push({ text: plainLanguageSummary, size: 10, gapAfter: 6 });
  }

  if (deadlines.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'समय-सीमाएं एवं मुख्य तिथियां:' : 'Deadlines & Key Dates:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const d of deadlines) {
      blocks.push({
        text: `- ${d.label}: ${d.dateText}${d.sourceReference ? ` [${d.sourceReference}]` : ''}`,
        size: 9.5,
      });
    }
  }

  if (checklist.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'तैयारी चेकलिस्ट:' : 'Preparation Checklist:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    for (const item of checklist) {
      blocks.push({
        text: `${item.completed ? '[x]' : '[ ]'} ${item.text}${
          item.sourceRef ? ` [${item.sourceRef}]` : ''
        }`,
        size: 9.5,
      });
    }
  }

  if (submissionInstructions) {
    blocks.push({
      text: lang === 'hi' ? 'जमा करने की प्रक्रिया:' : 'Submission Instructions:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    blocks.push({ text: submissionInstructions, size: 9.5 });
  }

  if (missingOrUnreadableNotes.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'अनुपलब्ध या अपठनीय भाग:' : 'Missing or Unreadable Notes:',
      size: 11,
      bold: true,
      color: '#991b1b',
    });
    for (const note of missingOrUnreadableNotes) blocks.push({ text: `- ${note}`, size: 9.5 });
  }

  blocks.push({
    text:
      lang === 'hi'
        ? 'सूचना: यह कानूनी सलाह नहीं है। जनसेतु कोई सरकारी फॉर्म सबमिट नहीं करता।'
        : 'Notice: AI suggestion, verify before use. Informational guidance only — JANSETU does not submit official forms.',
    size: 8.5,
  });

  saveBlocksAsPdf(blocks, `jansetu-document-checklist-${Date.now()}.pdf`);
}

export function downloadSchemeChecklistPdf(params: {
  scheme: SchemeItem;
  evaluation?: EligibilityEvaluation;
  savedChecklist?: SavedSchemeChecklistItem[];
  lang: Language;
}) {
  const { scheme, evaluation, savedChecklist, lang } = params;
  const title = lang === 'hi' ? scheme.titleHi : scheme.titleEn;
  const ministry = lang === 'hi' ? scheme.ministryHi : scheme.ministryEn;
  const benefit = lang === 'hi' ? scheme.benefitHi : scheme.benefitEn;
  const eligibility = lang === 'hi' ? scheme.eligibilitySummaryHi : scheme.eligibilitySummaryEn;
  const steps = lang === 'hi' ? scheme.applicationStepsHi : scheme.applicationStepsEn;
  const docs = lang === 'hi' ? scheme.documentsRequiredHi : scheme.documentsRequiredEn;

  const blocks: PdfBlock[] = [
    {
      text:
        lang === 'hi'
          ? 'जनसेतु (JANSETU) - सरकारी योजना दस्तावेज़ चेकलिस्ट (प्रोटोटाइप)'
          : 'JANSETU - Government Scheme Checklist (Prototype)',
      size: 14,
      bold: true,
      color: '#1b4332',
      gapAfter: 6,
    },
    {
      text: `${scheme.level} | ${scheme.category} | ${ministry}`,
      size: 9.5,
      bold: true,
    },
    { text: title, size: 12, bold: true, color: '#1b4332' },
    { text: benefit, size: 10, gapAfter: 6 },
  ];

  if (evaluation) {
    blocks.push({
      text: `${lang === 'hi' ? 'नियम इंजन स्थिति' : 'Rules Match Status'}: ${evaluation.status}`,
      size: 10,
      bold: true,
    });
  }

  blocks.push({
    text: lang === 'hi' ? 'पात्रता सारांश:' : 'Eligibility Summary:',
    size: 11,
    bold: true,
    color: '#1b4332',
  });
  blocks.push({ text: eligibility, size: 9.5, gapAfter: 6 });

  blocks.push({
    text: lang === 'hi' ? 'दस्तावेज़ तैयारी चेकलिस्ट:' : 'Document Preparation Checklist:',
    size: 11,
    bold: true,
    color: '#1b4332',
  });

  if (savedChecklist && savedChecklist.length > 0) {
    for (const item of savedChecklist) {
      blocks.push({
        text: `${item.completed ? '[x]' : '[ ]'} ${lang === 'hi' ? item.labelHi : item.labelEn}`,
        size: 9.5,
      });
    }
  } else {
    for (const d of docs) {
      blocks.push({ text: `[ ] ${d}`, size: 9.5 });
    }
  }

  if (steps.length > 0) {
    blocks.push({
      text: lang === 'hi' ? 'आवेदन चरण:' : 'Application Steps:',
      size: 11,
      bold: true,
      color: '#1b4332',
    });
    steps.forEach((step, idx) => {
      blocks.push({ text: `${idx + 1}. ${step}`, size: 9.5 });
    });
  }

  blocks.push({
    text: `${lang === 'hi' ? 'आधिकारिक पोर्टल' : 'Official Portal'}: ${scheme.officialUrl}`,
    size: 9,
    gapAfter: 4,
  });
  blocks.push({
    text:
      lang === 'hi'
        ? 'प्रोटोटाइप सूचना: यह मिलान आधिकारिक स्वीकृति नहीं है। अंतिम निर्णय संबंधित सरकारी विभाग द्वारा किया जाता है।'
        : 'Prototype Notice: A rules match is not official approval. Official authorities decide final eligibility.',
    size: 8.5,
  });

  saveBlocksAsPdf(blocks, `jansetu-scheme-${scheme.id}.pdf`);
}
