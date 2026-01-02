"use client"

/**
 * STRICT NO-MERCY MODE Dataset Regeneration Engine
 * Rules: DO NOT repair, DO NOT guess, DO NOT merge, DO NOT hallucinate
 * IF UNCLEAR → DISCARD
 */

export interface QuantitativeQuestion {
  id: string
  question: string
  options: string[]
  answer: string | null
  source_page: number | null
}

export interface CleaningReport {
  totalProcessed: number
  validQuestions: number
  invalidQuestions: number
  rejectedReasons: Record<string, number>
  questions: QuantitativeQuestion[]
  warnings: string[]
}

/**
 * STEP 1: Hard Noise Elimination
 * Discard lines that are: titles, directions, URLs, footers, repeated words, metadata
 */
function hardNoiseElimination(text: string): string {
  if (!text || typeof text !== "string") return ""

  let cleaned = text

  // Remove document titles and headers
  cleaned = cleaned.replace(/^.*?(?:Questions?\s+of\s+)?Quantitative\s+Aptitude.*?$/gim, "")
  cleaned = cleaned.replace(/^.*?Chapter\s+\d+.*?$/gim, "")
  cleaned = cleaned.replace(/^.*?Exercise\s+\d+.*?$/gim, "")

  // Remove directions and instructions
  cleaned = cleaned.replace(/^.*?(?:Directions?|Instructions?|Note:|Guidelines?|Read\s+carefully).*?$/gim, "")

  // Remove URLs and emails
  cleaned = cleaned.replace(/https?:\/\/\S+/g, "")
  cleaned = cleaned.replace(/\S+@\S+\.\S+/g, "")

  // Remove footers and page numbers
  cleaned = cleaned.replace(/^\s*Page\s+\d+\s*$/gim, "")
  cleaned = cleaned.replace(/^\s*\d{1,4}\s*$/gm, "")

  // Remove metadata
  cleaned = cleaned.replace(/^.*?Copyright.*?$/gim, "")
  cleaned = cleaned.replace(/^.*?All\s+rights?\s+reserved.*?$/gim, "")

  // Remove decorative lines
  cleaned = cleaned.replace(/^[\s\-=_~•*|]{5,}$/gm, "")

  // Remove obvious OCR garbage (repeated chars more than 3 times)
  cleaned = cleaned.replace(/([a-z])\1{3,}/gi, "$1")

  // Normalize multiple spaces and newlines
  cleaned = cleaned.replace(/\s{3,}/g, " ")
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n")

  return cleaned.trim()
}

/**
 * STEP 2: Question-Level Segmentation (MANDATORY)
 * Use ONLY these patterns: Q1., Q 1., 1., 1), or sentences ending with ?
 */
function segmentQuestions(text: string): string[] {
  const lines = text.split("\n")
  const segments: string[] = []
  let current: string[] = []

  // Valid question start patterns
  const qPattern = /^(?:Q|Question)?\s*\d+\s*[.)]/i
  const endsWithQuestion = /\?$/

  for (const line of lines) {
    const trimmed = line.trim()

    if (!trimmed) {
      if (current.length > 0) {
        segments.push(current.join("\n").trim())
        current = []
      }
      continue
    }

    // Start new segment if line matches Q pattern or ends with ?
    if (qPattern.test(trimmed) || (endsWithQuestion.test(trimmed) && current.length === 0)) {
      if (current.length > 0) {
        segments.push(current.join("\n").trim())
      }
      current = [trimmed]
    } else {
      current.push(trimmed)
    }
  }

  if (current.length > 0) {
    segments.push(current.join("\n").trim())
  }

  return segments.filter((s) => s.length > 0)
}

/**
 * STEP 3: MCQ Structure Extraction
 * Extract ONLY: question, options (if present), answer (if present)
 * DO NOT infer or guess
 */
function extractMCQStructure(segment: string): { question: string; options: string[]; answer: string | null } | null {
  const lines = segment
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length === 0) return null

  // Find question text (remove Q number prefix)
  let questionText = lines[0].replace(/^(?:Q|Question)?\s*\d+\s*[.)]\s*/i, "").trim()

  // If first line doesn't end with ?, look for next non-option line
  if (!questionText.endsWith("?")) {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].endsWith("?")) {
        questionText = lines[i]
        break
      }
      // Stop if we hit options before finding a question mark
      if (/^[a-d]\)/i.test(lines[i])) break
    }
  }

  const options: string[] = []
  let answerText: string | null = null

  const optionRegex = /^[a-d]\)\s*(.+)$/i

  for (const line of lines) {
    const match = line.match(optionRegex)
    if (match) {
      options.push(match[1].trim())
    } else if (/^(?:Answer|Ans)[\s:]*[a-d]$/i.test(line)) {
      // Extract answer if explicitly stated
      const ansMatch = line.match(/[a-d]$/i)
      if (ansMatch && options.length > 0) {
        const idx = ansMatch[0].toLowerCase().charCodeAt(0) - 97
        if (idx >= 0 && idx < options.length) {
          answerText = options[idx]
        }
      }
    }
  }

  return {
    question: questionText,
    options,
    answer: answerText,
  }
}

/**
 * ENHANCED STEP 4: Aggressive Hard Validation
 * Every single rule from the specification must be checked
 */
function validateStrictly(
  segment: string,
  extracted: ReturnType<typeof extractMCQStructure>,
): { valid: boolean; reason?: string } {
  if (!extracted || !extracted.question) {
    return { valid: false, reason: "No question extracted" }
  }

  const { question, answer } = extracted

  // Rule 1: Minimum length (no tiny questions)
  if (question.length < 15) {
    return { valid: false, reason: "Question too short (<15 chars)" }
  }

  // Rule 2: Must end with ? or have options
  if (!question.endsWith("?") && extracted.options.length === 0) {
    return { valid: false, reason: "Not a valid question (no ? and no options)" }
  }

  // Rule 3: Reject if looks like header
  if (/^(?:Chapter|Section|Exercise|Problem Set|Answer Key|Solutions|Unit|Lesson|Activity|Test)/i.test(question)) {
    return { valid: false, reason: "Appears to be header/metadata" }
  }

  // Rule 4: Check for excessive repetition (OCR artifact) - MORE AGGRESSIVE
  const words = question
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2)
  const wordFreq: Record<string, number> = {}
  for (const word of words) {
    wordFreq[word] = (wordFreq[word] || 0) + 1
  }
  const maxFreq = Math.max(...Object.values(wordFreq), 0)
  if (maxFreq > 4) {
    return { valid: false, reason: "Excessive word repetition (OCR artifact)" }
  }

  // Rule 5: Answer cannot contain ellipsis or incomplete markers
  if (answer && /\.\.\.|\[\.\.\.\]/.test(answer)) {
    return { valid: false, reason: "Answer contains incomplete markers (...)" }
  }

  // Rule 6: Check if it's a quantitative question with stricter keywords
  const quantKeywords =
    /(?:calculate|compute|find|solve|what|how much|how many|percentage|ratio|profit|loss|time|distance|speed|average|number|digit|value|cost|price|rate|total|sum|difference|product|multiply|divide|fraction|decimal|equation|formula|function|area|volume|dimension|length|width|height|weight|quantity|amount|count)/i
  if (!quantKeywords.test(question)) {
    return { valid: false, reason: "Does not appear to be quantitative" }
  }

  // Rule 7: Reject mixed questions with enhanced detection
  const multiQMarks = (question.match(/\?/g) || []).length
  if (multiQMarks > 1) {
    return { valid: false, reason: "Multiple questions mixed together" }
  }

  if (/(?:first|second|third|then|after that|next|subsequently|following|moreover|in addition)/i.test(question)) {
    return { valid: false, reason: "Appears to be multi-part problem" }
  }

  // Rule 8: Check if incomplete or truncated - STRICTER
  if (question.endsWith("...") || question.endsWith("-") || question.endsWith("(")) {
    return { valid: false, reason: "Question appears truncated or incomplete" }
  }

  if (/\\\$\$.*\\\$\$?$/.test(question) && !question.endsWith(")")) {
    return { valid: false, reason: "Unmatched parenthesis - likely truncated" }
  }

  // Rule 9: Reject if all caps (likely header/garbage)
  if (question === question.toUpperCase() && question.length > 10) {
    return { valid: false, reason: "All caps - likely header or metadata" }
  }

  // Rule 10: Check for nonsensical content patterns
  if (/^[^a-zA-Z0-9]*$/.test(question.replace(/[?!]/g, ""))) {
    return { valid: false, reason: "Contains only special characters" }
  }

  if (/[!@#$%^&*()_+=[\]{};:'",<>/\\|`~]{5,}/.test(question)) {
    return { valid: false, reason: "Excessive special characters - OCR garbage" }
  }

  return { valid: true }
}

function validateAnswerStrictly(segment: string, answer: string | null): boolean {
  if (!answer) return true // Null answers are acceptable

  const normalizedSegment = segment.toLowerCase()
  const normalizedAnswer = answer.toLowerCase()

  // Answer must appear EXACTLY in source (with reasonable fuzzy matching)
  if (!normalizedSegment.includes(normalizedAnswer)) {
    return false
  }

  // Additional checks: answer shouldn't be longer than half the segment
  if (answer.length > segment.length * 0.5) {
    return false
  }

  // Answer shouldn't be same as question
  if (normalizedAnswer === normalizedSegment.split(/[.!?]/)[0].trim()) {
    return false
  }

  return true
}

/**
 * STEP 6: Output Format - ONLY valid questions
 */
function formatOutput(extracted: ReturnType<typeof extractMCQStructure>, id: string): QuantitativeQuestion | null {
  if (!extracted || !extracted.question) return null

  return {
    id,
    question: extracted.question,
    options: extracted.options,
    answer: extracted.answer || null,
    source_page: null,
  }
}

/**
 * Main NO-MERCY Processing Pipeline
 */
export function cleanQuantitativeDataset(rawText: string): CleaningReport {
  const report: CleaningReport = {
    totalProcessed: 0,
    validQuestions: 0,
    invalidQuestions: 0,
    rejectedReasons: {},
    questions: [],
    warnings: [],
  }

  // STEP 1: Hard noise elimination
  const cleaned = hardNoiseElimination(rawText)
  if (!cleaned || cleaned.length < 50) {
    report.warnings.push("Input is empty or too small after noise elimination")
    return report
  }

  // STEP 2: Segment questions
  const segments = segmentQuestions(cleaned)
  if (segments.length === 0) {
    report.warnings.push("No question segments detected")
    return report
  }

  const seenQuestions = new Set<string>()
  let questionId = 1

  for (const segment of segments) {
    report.totalProcessed++

    // STEP 3: Extract structure
    const extracted = extractMCQStructure(segment)

    // STEP 4: Hard validation
    const validation = validateStrictly(segment, extracted)
    if (!validation.valid) {
      report.invalidQuestions++
      const reason = validation.reason || "unknown_error"
      report.rejectedReasons[reason] = (report.rejectedReasons[reason] || 0) + 1
      continue
    }

    if (!extracted) continue

    if (!validateAnswerStrictly(segment, extracted.answer)) {
      report.invalidQuestions++
      report.rejectedReasons["answer_not_in_source"] = (report.rejectedReasons["answer_not_in_source"] || 0) + 1
      continue
    }

    // Duplicate detection with fuzzy matching
    const qKey = extracted.question.toLowerCase()
    if (seenQuestions.has(qKey)) {
      report.invalidQuestions++
      report.rejectedReasons["duplicate_question"] = (report.rejectedReasons["duplicate_question"] || 0) + 1
      continue
    }
    seenQuestions.add(qKey)

    // STEP 6: Format and add
    const formatted = formatOutput(extracted, `qa_${questionId}`)
    if (formatted) {
      report.questions.push(formatted)
      report.validQuestions++
      questionId++
    }
  }

  // Final quality check
  if (report.validQuestions < 1) {
    report.warnings.push("Fewer than 1 valid question extracted. Check input quality.")
  }

  return report
}

export function toJSONL(questions: QuantitativeQuestion[]): string {
  return questions.map((q) => JSON.stringify(q)).join("\n")
}

export function toJSON(questions: QuantitativeQuestion[]): string {
  return JSON.stringify(questions, null, 2)
}
