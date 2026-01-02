export interface CostEstimate {
  provider: "openai" | "claude" | "llama" | "mistral"
  totalTokens: number
  estimatedCost: number
  estimatedTime: number // in seconds
  formattedCost: string
  formattedTime: string
}

const PRICING = {
  openai: {
    input: 0.0005 / 1000,
    output: 0.0015 / 1000,
  },
  claude: {
    input: 0.003 / 1000,
    output: 0.009 / 1000,
  },
  llama: { input: 0, output: 0 }, // Open source
  mistral: { input: 0, output: 0 }, // Open source
}

export function estimateCost(
  inputTokens: number,
  outputTokens: number,
  provider: "openai" | "claude" | "llama" | "mistral" = "openai",
): CostEstimate {
  const pricing = PRICING[provider]

  const inputCost = inputTokens * pricing.input
  const outputCost = outputTokens * pricing.output
  const totalCost = inputCost + outputCost

  const tokensPerSecond = provider === "openai" ? 100 : provider === "claude" ? 60 : 150
  const estimatedTime = (inputTokens + outputTokens) / tokensPerSecond

  const formattedCost = totalCost === 0 ? "Free (Open Source)" : `$${totalCost.toFixed(4)}`
  const formattedTime =
    estimatedTime < 60
      ? `${Math.ceil(estimatedTime)}s`
      : `${Math.ceil(estimatedTime / 60)}m ${Math.ceil(estimatedTime % 60)}s`

  return {
    provider,
    totalTokens: inputTokens + outputTokens,
    estimatedCost: totalCost,
    estimatedTime,
    formattedCost,
    formattedTime,
  }
}

export function calculateTokensFromItems(items: Record<string, unknown>[]): {
  inputTokens: number
  outputTokens: number
} {
  let inputTokens = 0
  let outputTokens = 0

  for (const item of items) {
    const instruction = (item.question || item.instruction || item.prompt || item.input || "").toString()
    const response = (item.answer || item.output || item.completion || item.response || "").toString()

    inputTokens += Math.ceil(instruction.split(/\s+/).length * 1.3)
    outputTokens += Math.ceil(response.split(/\s+/).length * 1.3)
  }

  return { inputTokens, outputTokens }
}
