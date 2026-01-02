import type { DatasetItem } from "./types"

export interface ValidationError {
  itemIndex: number
  itemId: string
  errors: string[]
  severity: "critical" | "warning" | "info"
}

export interface ValidationReport {
  totalItems: number
  validItems: number
  invalidItems: number
  errors: ValidationError[]
  summary: string
}

export function validateDataset(items: DatasetItem[]): ValidationReport {
  const errors: ValidationError[] = []
  let validItems = 0

  items.forEach((item, idx) => {
    const itemErrors: string[] = []

    if (!item) {
      itemErrors.push("Item is null or undefined")
    } else {
      const instruction = item.question || item.instruction || item.prompt || item.input
      const response = item.answer || item.output || item.completion || item.response

      if (!instruction || typeof instruction !== "string") {
        itemErrors.push("Missing or invalid instruction/question field")
      } else if (instruction.length < 5) {
        itemErrors.push("Instruction too short (< 5 characters)")
      } else if (instruction.length > 10000) {
        itemErrors.push("Instruction too long (> 10000 characters)")
      }

      if (!response || typeof response !== "string") {
        itemErrors.push("Missing or invalid response/answer field")
      } else if (response.length < 10) {
        itemErrors.push("Response too short (< 10 characters)")
      } else if (response.length > 50000) {
        itemErrors.push("Response too long (> 50000 characters)")
      }

      const lowValuePatterns = [/^[\s.!?]*$/, /^(undefined|null|n\/a|na|none)$/i, /^placeholder/i]

      if (typeof instruction === "string") {
        for (const pattern of lowValuePatterns) {
          if (pattern.test(instruction)) {
            itemErrors.push("Instruction appears to be placeholder/null value")
            break
          }
        }
      }

      if (typeof response === "string") {
        for (const pattern of lowValuePatterns) {
          if (pattern.test(response)) {
            itemErrors.push("Response appears to be placeholder/null value")
            break
          }
        }
      }

      if (typeof instruction === "string" && typeof response === "string") {
        const similarity = calculateStringSimilarity(instruction, response)
        if (similarity > 0.9) {
          itemErrors.push("Instruction and response are suspiciously similar")
        }
      }

      try {
        JSON.stringify(item)
      } catch {
        itemErrors.push("Item contains non-JSON-serializable content")
      }
    }

    if (itemErrors.length > 0) {
      errors.push({
        itemIndex: idx,
        itemId: item?.id || `item-${idx}`,
        errors: itemErrors,
        severity: itemErrors.some((e) => e.includes("Missing")) ? "critical" : "warning",
      })
    } else {
      validItems++
    }
  })

  const summary =
    validItems === items.length
      ? "All items are valid"
      : `${validItems}/${items.length} items are valid. ${errors.length} issues detected.`

  return {
    totalItems: items.length,
    validItems,
    invalidItems: items.length - validItems,
    errors,
    summary,
  }
}

function calculateStringSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().split(" ")
  const s2 = str2.toLowerCase().split(" ")
  const common = s1.filter((word) => s2.includes(word)).length
  return common / Math.max(s1.length, s2.length)
}

export function scanForSafetyIssues(items: DatasetItem[]): ValidationError[] {
  const errors: ValidationError[] = []

  const harmfulPatterns = [
    { pattern: /hate|racist|sexist|discriminatory/i, label: "Hateful content" },
    { pattern: /violence|kill|harm|abuse|assault/i, label: "Violent content" },
    { pattern: /password|credit card|ssn|secret key/i, label: "Sensitive information" },
    { pattern: /malware|exploit|hack|phish/i, label: "Malicious content" },
  ]

  items.forEach((item, idx) => {
    const itemErrors: string[] = []
    const text = [item.question, item.instruction, item.answer, item.response, item.text]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()

    for (const { pattern, label } of harmfulPatterns) {
      if (pattern.test(text)) {
        itemErrors.push(`Potential ${label} detected`)
      }
    }

    if (itemErrors.length > 0) {
      errors.push({
        itemIndex: idx,
        itemId: item?.id || `item-${idx}`,
        errors: itemErrors,
        severity: "warning",
      })
    }
  })

  return errors
}
