import type { DatasetItem } from "./types"

export interface SplitDataset {
  train: DatasetItem[]
  validation: DatasetItem[]
  test: DatasetItem[]
}

export function splitDataset(
  items: DatasetItem[],
  trainRatio = 0.8,
  validationRatio = 0.1,
  testRatio = 0.1,
): SplitDataset {
  if (!Array.isArray(items) || items.length === 0) {
    return { train: [], validation: [], test: [] }
  }

  const totalRatio = trainRatio + validationRatio + testRatio
  if (Math.abs(totalRatio - 1) > 0.01) {
    console.warn("Ratios do not sum to 1, normalizing...")
    trainRatio = trainRatio / totalRatio
    validationRatio = validationRatio / totalRatio
    testRatio = testRatio / totalRatio
  }

  const shuffled = [...items].sort(() => Math.random() - 0.5)

  const trainSize = Math.ceil(shuffled.length * trainRatio)
  const validationSize = Math.ceil(shuffled.length * validationRatio)

  const train = shuffled.slice(0, trainSize)
  const validation = shuffled.slice(trainSize, trainSize + validationSize)
  const test = shuffled.slice(trainSize + validationSize)

  return { train, validation, test }
}

export function exportSplitDataset(
  split: SplitDataset,
  format: "json" | "jsonl" = "json",
): { train: string; validation: string; test: string } {
  const formatData = (items: DatasetItem[]) => {
    if (format === "jsonl") {
      return items.map((item) => JSON.stringify(item)).join("\n")
    }
    return JSON.stringify(items, null, 2)
  }

  return {
    train: formatData(split.train),
    validation: formatData(split.validation),
    test: formatData(split.test),
  }
}
