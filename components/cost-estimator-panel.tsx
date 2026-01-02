"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { calculateTokensFromItems, estimateCost } from "@/lib/cost-estimator"
import type { DatasetItem } from "@/lib/types"

interface CostEstimatorPanelProps {
  items: DatasetItem[]
}

export function CostEstimatorPanel({ items }: CostEstimatorPanelProps) {
  const { inputTokens, outputTokens } = calculateTokensFromItems(items)

  const providers = [
    { name: "openai", label: "OpenAI GPT-3.5" },
    { name: "claude", label: "Anthropic Claude" },
    { name: "llama", label: "Meta LLaMA (OSS)" },
    { name: "mistral", label: "Mistral (OSS)" },
  ] as const

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fine-Tuning Cost Estimates</CardTitle>
        <CardDescription>
          Estimated costs for training on {items.length} items ({inputTokens.toLocaleString()} input tokens,{" "}
          {outputTokens.toLocaleString()} output tokens)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((provider) => {
            const estimate = estimateCost(inputTokens, outputTokens, provider.name)
            return (
              <div key={provider.name} className="rounded-lg border border-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-sm">{provider.label}</h4>
                  {provider.name === "llama" || provider.name === "mistral" ? (
                    <Badge variant="secondary" className="text-xs">
                      Open Source
                    </Badge>
                  ) : null}
                </div>
                <p className="text-2xl font-bold text-primary">{estimate.formattedCost}</p>
                <p className="text-xs text-muted-foreground">Estimated time: {estimate.formattedTime}</p>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
