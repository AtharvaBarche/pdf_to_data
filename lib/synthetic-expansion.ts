import type { DatasetItem } from "./types"

export interface SyntheticVariant {
  type: "paraphrased" | "extended" | "questioned" | "explained" | "simplified"
  text: string
}

export interface ExpandedDatasetItem extends DatasetItem {
  original: string
  synthetic_variants: SyntheticVariant[]
}

function extractMainContent(item: DatasetItem): string {
  const content = item.answer || item.response || item.output || item.completion || item.text || ""
  return String(content)
}

function paraphrase(text: string): string {
  if (!text || text.length < 20) return text

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  if (sentences.length === 0) return text

  const synonymMap: Record<string, string[]> = {
    important: ["crucial", "significant", "vital", "essential", "key"],
    show: ["demonstrate", "illustrate", "reveal", "display", "present"],
    big: ["large", "substantial", "significant", "major", "considerable"],
    small: ["minor", "slight", "minimal", "trivial", "insignificant"],
    good: ["excellent", "positive", "beneficial", "favorable", "advantageous"],
    bad: ["negative", "harmful", "detrimental", "adverse", "unfavorable"],
    make: ["create", "produce", "generate", "construct", "build"],
    use: ["utilize", "employ", "apply", "leverage", "harness"],
    help: ["assist", "support", "aid", "facilitate", "enable"],
    change: ["modify", "alter", "adjust", "transform", "shift"],
  }

  const paraphrased = sentences
    .map((sent) => {
      let modified = sent.trim()
      for (const [original, synonyms] of Object.entries(synonymMap)) {
        const regex = new RegExp(`\\b${original}\\b`, "gi")
        if (regex.test(modified)) {
          const synonym = synonyms[Math.floor(Math.random() * synonyms.length)]
          modified = modified.replace(regex, synonym)
        }
      }
      return modified
    })
    .join(". ")

  return paraphrased + (text.endsWith(".") ? "." : "")
}

function extend(text: string): string {
  if (!text || text.length < 20) return text

  const extensions = [
    " This concept is fundamental to understanding the broader implications.",
    " In practice, this principle is applied across various domains and contexts.",
    " Furthermore, this represents a key consideration in modern approaches.",
    " The significance of this cannot be overstated in contemporary analysis.",
    " This perspective provides valuable insights into the subject matter.",
  ]

  const extension = extensions[Math.floor(Math.random() * extensions.length)]
  return text + extension
}

function question(text: string): string {
  if (!text || text.length < 20) return text

  const words = text.split(" ").filter((w) => w.length > 3)
  if (words.length < 2) return text

  const keyWord = words[0]
  const questionStarters = [
    `How does ${keyWord} relate to the information provided?`,
    `What are the implications of ${keyWord}?`,
    `Why is ${keyWord} important in this context?`,
    `What can we infer about ${keyWord} from the following?`,
    `How would you explain ${keyWord}?`,
  ]

  return questionStarters[Math.floor(Math.random() * questionStarters.length)] + " " + text
}

function explain(text: string): string {
  if (!text || text.length < 20) return text

  const explanations = [
    "In simple terms, " + text.toLowerCase(),
    "To clarify, " + text.toLowerCase(),
    "Breaking it down: " + text.toLowerCase(),
    "Essentially, " + text.toLowerCase(),
    "To put it simply, " + text.toLowerCase(),
  ]

  return explanations[Math.floor(Math.random() * explanations.length)]
}

function simplify(text: string): string {
  if (!text || text.length < 20) return text.slice(0, 100) + "..."

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  if (sentences.length === 0) return text

  const simplified = sentences[0].trim()
  return simplified.length > 150 ? simplified.slice(0, 150) + "..." : simplified + "."
}

export function generateSyntheticVariants(item: DatasetItem, count = 5): SyntheticVariant[] {
  const content = extractMainContent(item)
  if (!content || content.length < 20) return []

  const variants: SyntheticVariant[] = []
  const variantTypes: Array<"paraphrased" | "extended" | "questioned" | "explained" | "simplified"> = [
    "paraphrased",
    "extended",
    "questioned",
    "explained",
    "simplified",
  ]

  for (let i = 0; i < Math.min(count, variantTypes.length); i++) {
    const type = variantTypes[i]
    let text = content

    switch (type) {
      case "paraphrased":
        text = paraphrase(content)
        break
      case "extended":
        text = extend(content)
        break
      case "questioned":
        text = question(content)
        break
      case "explained":
        text = explain(content)
        break
      case "simplified":
        text = simplify(content)
        break
    }

    if (text && text !== content) {
      variants.push({ type, text })
    }
  }

  return variants.slice(0, count)
}

export function expandDataset(items: DatasetItem[], variantCount = 5): ExpandedDatasetItem[] {
  return items.map((item) => ({
    ...item,
    original: extractMainContent(item),
    synthetic_variants: generateSyntheticVariants(item, variantCount),
  }))
}
