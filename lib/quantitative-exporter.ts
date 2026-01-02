"use client"

import type { QuantitativeQuestion } from "@/lib/types"

/**
 * Convert quantitative questions to JSON format
 */
export function toJSON(questions: QuantitativeQuestion[]): string {
  return JSON.stringify(questions, null, 2)
}

/**
 * Convert quantitative questions to JSONL format (one per line)
 */
export function toJSONL(questions: QuantitativeQuestion[]): string {
  return questions.map((q) => JSON.stringify(q)).join("\n")
}

/**
 * Convert to OpenAI fine-tuning format
 */
export function toOpenAIFormat(questions: QuantitativeQuestion[]): string {
  const data = questions.map((q) => ({
    messages: [
      {
        role: "user",
        content: q.question,
      },
      {
        role: "assistant",
        content: q.answer || "Answer not available",
      },
    ],
  }))
  return data.map((item) => JSON.stringify(item)).join("\n")
}

/**
 * Convert to Alpaca/Llama fine-tuning format
 */
export function toAlpacaFormat(questions: QuantitativeQuestion[]): string {
  const data = questions.map((q) => ({
    instruction: q.question,
    input:
      q.options.length > 0
        ? `Options: ${q.options.map((opt, i) => `(${String.fromCharCode(97 + i)}) ${opt}`).join(" ")}`
        : "",
    output: q.answer || "Answer not available",
  }))
  return data.map((item) => JSON.stringify(item)).join("\n")
}

/**
 * Convert to CSV format
 */
export function toCSV(questions: QuantitativeQuestion[]): string {
  const headers = ["ID", "Question", "Options", "Answer", "Source Page", "Validation Status"]
  const rows = questions.map((q) => [
    q.id,
    `"${q.question.replace(/"/g, '""')}"`,
    `"${q.options.join(" | ").replace(/"/g, '""')}"`,
    q.answer ? `"${q.answer.replace(/"/g, '""')}"` : "",
    q.source_page || "",
    q.validation_status,
  ])

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n")
}

/**
 * Convert to CSV with metadata format
 */
export function toCSVWithMetadata(questions: QuantitativeQuestion[]): string {
  const headers = [
    "ID",
    "Question",
    "Option A",
    "Option B",
    "Option C",
    "Option D",
    "Answer",
    "Source Page",
    "Extracted At",
    "Validation Status",
    "Option Count",
    "Question Length",
  ]

  const rows = questions.map((q) => [
    q.id,
    `"${q.question.replace(/"/g, '""')}"`,
    q.options[0] ? `"${q.options[0].replace(/"/g, '""')}"` : "",
    q.options[1] ? `"${q.options[1].replace(/"/g, '""')}"` : "",
    q.options[2] ? `"${q.options[2].replace(/"/g, '""')}"` : "",
    q.options[3] ? `"${q.options[3].replace(/"/g, '""')}"` : "",
    q.answer ? `"${q.answer.replace(/"/g, '""')}"` : "",
    q.source_page || "",
    q.extracted_at,
    q.validation_status,
    q.options.length,
    q.question.length,
  ])

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n")
}

/**
 * Convert to TXT chunks format
 */
export function toTXTChunks(questions: QuantitativeQuestion[]): string {
  return questions
    .map((q) => {
      const lines = [
        `Q: ${q.question}`,
        ...(q.options.length > 0
          ? ["Options:", ...q.options.map((opt, i) => `  (${String.fromCharCode(97 + i)}) ${opt}`)]
          : []),
        ...(q.answer ? [`Answer: ${q.answer}`] : []),
        ...(q.source_page ? [`Source: Page ${q.source_page}`] : []),
      ]
      return lines.join("\n")
    })
    .join("\n---\n")
}

/**
 * Download file helper
 */
export function downloadFile(content: string, filename: string, mimeType = "application/json") {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
