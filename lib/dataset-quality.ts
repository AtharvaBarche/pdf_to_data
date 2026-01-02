import type { DatasetItem } from "./types"

export interface QualityMetrics {
  totalItems: number
  averageTokenLength: number
  readabilityScore: number
  instructionDiversity: number
  redundancyPercentage: number
  noiseLevel: number
  completenessScore: number
  overallQualityScore: number
}

export interface QualityRecommendation {
  issue: string
  suggestion: string
  severity: "high" | "medium" | "low"
  itemsAffected: number
}

function estimateTokenCount(text: string): number {
  if (!text) return 0
  return Math.ceil(text.split(/\s+/).length * 1.3)
}

function calculateReadability(text: string): number {
  if (!text || text.length < 10) return 0

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  const words = text.split(/\s+/)
  const avgSentenceLength = words.length / Math.max(sentences.length, 1)

  const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / Math.max(words.length, 1)

  const flesch = 206.835 - 1.015 * avgSentenceLength - 84.6 * (avgWordLength / 5)
  return Math.max(0, Math.min(100, flesch))
}

function calculateDiversity(items: DatasetItem[]): number {
  if (items.length < 2) return 100

  const textSamples = items.slice(0, Math.min(50, items.length)).map((item) => {
    const content = (item.question || item.instruction || item.prompt || item.text || "").toString()
    return content.toLowerCase().split(/\s+/).slice(0, 10).join(" ")
  })

  const uniqueSamples = new Set(textSamples)
  return Math.round((uniqueSamples.size / textSamples.length) * 100)
}

function calculateRedundancy(items: DatasetItem[]): number {
  if (items.length < 2) return 0

  let redundantPairs = 0
  const sampleSize = Math.min(50, items.length)

  for (let i = 0; i < sampleSize; i++) {
    for (let j = i + 1; j < sampleSize; j++) {
      const text1 = (items[i].question || items[i].text || "").toString().toLowerCase()
      const text2 = (items[j].question || items[j].text || "").toString().toLowerCase()

      const similarity = calculateSimilarity(text1, text2)
      if (similarity > 0.85) redundantPairs++
    }
  }

  const totalPairs = (sampleSize * (sampleSize - 1)) / 2
  return Math.round((redundantPairs / totalPairs) * 100)
}

function calculateSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0

  const s1 = str1.split(" ")
  const s2 = str2.split(" ")
  const common = s1.filter((word) => s2.includes(word)).length

  return common / Math.max(s1.length, s2.length)
}

function detectNoise(items: DatasetItem[]): number {
  let noisyItems = 0

  for (const item of items) {
    const text = (item.text || item.answer || "").toString()
    const patterns = [/[[\]{}]/g, /[^\w\s.!?]/g, /\b(null|undefined|n\/a|nan)\b/gi]

    let noiseScore = 0
    for (const pattern of patterns) {
      const matches = text.match(pattern)
      noiseScore += (matches?.length || 0) / text.length
    }

    if (noiseScore > 0.1) noisyItems++
  }

  return Math.round((noisyItems / items.length) * 100)
}

export function calculateQualityMetrics(items: DatasetItem[]): QualityMetrics {
  if (!items || items.length === 0) {
    return {
      totalItems: 0,
      averageTokenLength: 0,
      readabilityScore: 0,
      instructionDiversity: 0,
      redundancyPercentage: 0,
      noiseLevel: 0,
      completenessScore: 0,
      overallQualityScore: 0,
    }
  }

  const tokenCounts = items.map((item) => {
    const content = (item.answer || item.response || item.text || "").toString()
    return estimateTokenCount(content)
  })

  const avgTokenLength = Math.round(tokenCounts.reduce((a, b) => a + b, 0) / items.length)

  const readabilityScores = items.map((item) => {
    const content = (item.answer || item.response || item.text || "").toString()
    return calculateReadability(content)
  })

  const avgReadability = Math.round(readabilityScores.reduce((a, b) => a + b, 0) / items.length)

  const diversity = calculateDiversity(items)
  const redundancy = calculateRedundancy(items)
  const noise = detectNoise(items)

  const completeness = Math.round(
    (items.filter(
      (item) => (item.question || item.instruction || item.prompt) && (item.answer || item.response || item.output),
    ).length /
      items.length) *
      100,
  )

  const overallScore = Math.round(
    (avgReadability * 0.25 + diversity * 0.25 + (100 - redundancy) * 0.25 + completeness * 0.25) * 0.8 + 20,
  )

  return {
    totalItems: items.length,
    averageTokenLength: avgTokenLength,
    readabilityScore: avgReadability,
    instructionDiversity: diversity,
    redundancyPercentage: redundancy,
    noiseLevel: noise,
    completenessScore: completeness,
    overallQualityScore: Math.max(0, Math.min(100, overallScore)),
  }
}

export function generateQualityRecommendations(metrics: QualityMetrics, items: DatasetItem[]): QualityRecommendation[] {
  const recommendations: QualityRecommendation[] = []

  if (metrics.averageTokenLength > 2000) {
    recommendations.push({
      issue: "Very long responses",
      suggestion: "Consider breaking down long responses into smaller chunks for better training",
      severity: "medium",
      itemsAffected: Math.round(items.length * 0.2),
    })
  }

  if (metrics.redundancyPercentage > 20) {
    recommendations.push({
      issue: "High redundancy detected",
      suggestion: "Remove or rephrase duplicate items to increase diversity",
      severity: "high",
      itemsAffected: Math.round(items.length * (metrics.redundancyPercentage / 100)),
    })
  }

  if (metrics.instructionDiversity < 50) {
    recommendations.push({
      issue: "Low instruction diversity",
      suggestion: "Paraphrase instructions to create more variety in phrasing",
      severity: "high",
      itemsAffected: Math.round(items.length * 0.3),
    })
  }

  if (metrics.noiseLevel > 15) {
    recommendations.push({
      issue: "Noise detected in content",
      suggestion: "Clean up special characters and malformed text",
      severity: "medium",
      itemsAffected: Math.round(items.length * (metrics.noiseLevel / 100)),
    })
  }

  if (metrics.readabilityScore < 40) {
    recommendations.push({
      issue: "Low readability score",
      suggestion: "Simplify complex sentences and use clearer language",
      severity: "medium",
      itemsAffected: Math.round(items.length * 0.4),
    })
  }

  if (metrics.completenessScore < 90) {
    recommendations.push({
      issue: "Incomplete entries",
      suggestion: "Ensure all items have both questions/instructions and answers/responses",
      severity: "high",
      itemsAffected: Math.round(items.length * (1 - metrics.completenessScore / 100)),
    })
  }

  return recommendations
}
