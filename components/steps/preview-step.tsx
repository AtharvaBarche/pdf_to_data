"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Copy, Check } from "lucide-react"
import type { DatasetConfig, GeneratedDataset } from "@/components/dataset-workspace"
import { PURPOSE_CONFIG } from "@/lib/types"
import { calculateQualityMetrics, generateQualityRecommendations } from "@/lib/dataset-quality"

interface PreviewStepProps {
  dataset: GeneratedDataset
  config: DatasetConfig
  onExport: () => void
  onBack: () => void
}

type DatasetItemType = Record<string, unknown>

export function PreviewStep({ dataset, config, onExport, onBack }: PreviewStepProps) {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set([0, 1, 2]))
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const toggleExpand = useCallback((index: number) => {
    setExpandedItems((prev) => {
      const newExpanded = new Set(prev)
      if (newExpanded.has(index)) {
        newExpanded.delete(index)
      } else {
        newExpanded.add(index)
      }
      return newExpanded
    })
  }, [])

  const copyItem = useCallback(async (item: DatasetItemType, index: number) => {
    try {
      const text = JSON.stringify(item, null, 2)

      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const textArea = document.createElement("textarea")
        textArea.value = text
        textArea.style.position = "fixed"
        textArea.style.left = "-999999px"
        document.body.appendChild(textArea)
        textArea.select()
        document.execCommand("copy")
        document.body.removeChild(textArea)
      }

      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    } catch (err) {
      console.error("Failed to copy:", err)
    }
  }, [])

  const getDatasetTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      qa_pairs: "Q&A Pairs",
      instruction_response: "Instruction-Response",
      conversation: "Conversation",
      mcq: "Multiple Choice Questions",
      completion: "Text Completion",
      summarization: "Summarization",
      script_dialogue: "Script/Dialogue",
      evaluation: "Evaluation Set",
      raw_chunks: "Raw Chunks",
    }
    return labels[type] || type
  }

  const getItemPreview = (item: DatasetItemType): string => {
    if (!item) return "Empty item"

    if (config.datasetType === "qa_pairs" && item.question) {
      return String(item.question)
    }
    if (config.datasetType === "instruction_response" && item.instruction) {
      return String(item.instruction)
    }
    if (config.datasetType === "conversation" && item.messages) {
      const messages = item.messages as { role: string; content: string }[]
      return messages?.[0]?.content || "Conversation"
    }
    if (config.datasetType === "mcq" && item.question) {
      return String(item.question)
    }
    if (config.datasetType === "completion" && item.prompt) {
      const prompt = String(item.prompt)
      return prompt.length > 100 ? prompt.slice(0, 100) + "..." : prompt
    }
    if (config.datasetType === "summarization" && item.title) {
      return String(item.title)
    }
    if (config.datasetType === "script_dialogue") {
      if (item.scene_heading) return String(item.scene_heading)
      if (item.character) return `${item.character}: ...`
      if (item.prompt) return String(item.prompt)
    }
    if (config.datasetType === "evaluation") {
      if (item.input) {
        const input = String(item.input)
        return input.length > 80 ? input.slice(0, 80) + "..." : input
      }
    }
    if (item.text) {
      const text = String(item.text)
      return text.length > 100 ? text.slice(0, 100) + "..." : text
    }
    return `Item ${item.id || ""}`
  }

  const renderItem = (item: DatasetItemType, index: number) => {
    if (!item) return null

    const isExpanded = expandedItems.has(index)

    return (
      <div key={`item-${index}`} className="rounded-lg border border-border bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => toggleExpand(index)}
          className="flex w-full items-center justify-between p-4 text-left hover:bg-secondary/50 transition-colors"
          aria-expanded={isExpanded}
          aria-controls={`item-content-${index}`}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
              {index + 1}
            </span>
            <span className="font-medium text-foreground truncate">{getItemPreview(item)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                copyItem(item, index)
              }}
              className="h-8 w-8 p-0"
              aria-label={copiedIndex === index ? "Copied" : "Copy item"}
            >
              {copiedIndex === index ? (
                <Check className="h-4 w-4 text-accent" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              )}
            </Button>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
        </button>

        {isExpanded && (
          <div id={`item-content-${index}`} className="border-t border-border bg-secondary/30 p-4 space-y-3">
            {Object.entries(item).map(([key, value]) => (
              <div key={`${index}-${key}`}>
                <span className="text-xs font-medium uppercase tracking-wide text-primary">
                  {key.replace(/_/g, " ")}
                </span>
                <div className="mt-1 text-sm text-foreground">
                  {Array.isArray(value) ? (
                    typeof value[0] === "object" ? (
                      <div className="space-y-2">
                        {value.map((v, i) => (
                          <div key={`${index}-${key}-${i}`} className="rounded bg-background p-2 text-xs">
                            <pre className="whitespace-pre-wrap">{JSON.stringify(v, null, 2)}</pre>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <ul className="list-inside list-disc space-y-1">
                        {value.map((v, i) => (
                          <li key={`${index}-${key}-${i}`}>{String(v)}</li>
                        ))}
                      </ul>
                    )
                  ) : typeof value === "object" && value !== null ? (
                    <pre className="rounded bg-background p-2 text-xs whitespace-pre-wrap">
                      {JSON.stringify(value, null, 2)}
                    </pre>
                  ) : (
                    <p className="whitespace-pre-wrap">{String(value ?? "")}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const items = dataset?.items || []
  const sampleItems = items.slice(0, 3)
  const purposeLabel = PURPOSE_CONFIG[config.purpose]?.label || config.purpose

  const qualityMetrics = dataset?.items ? calculateQualityMetrics(dataset.items) : null
  const recommendations = qualityMetrics ? generateQualityRecommendations(qualityMetrics, dataset?.items || []) : []

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {qualityMetrics && (
        <Card className="border-accent/50 bg-accent/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>Dataset Quality Score: {qualityMetrics.overallQualityScore}/100</span>
            </CardTitle>
            <CardDescription>Comprehensive quality analysis of your training dataset</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Avg Token Length</p>
                <p className="text-lg font-semibold">{qualityMetrics.averageTokenLength}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Readability</p>
                <p className="text-lg font-semibold">{qualityMetrics.readabilityScore}%</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Diversity</p>
                <p className="text-lg font-semibold">{qualityMetrics.instructionDiversity}%</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Redundancy</p>
                <p className="text-lg font-semibold text-destructive">{qualityMetrics.redundancyPercentage}%</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Noise Level</p>
                <p className="text-lg font-semibold">{qualityMetrics.noiseLevel}%</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Completeness</p>
                <p className="text-lg font-semibold text-accent">{qualityMetrics.completenessScore}%</p>
              </div>
            </div>
            {recommendations.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium">Improvement Recommendations:</p>
                {recommendations.slice(0, 3).map((rec, idx) => (
                  <div
                    key={idx}
                    className={`text-xs p-2 rounded ${rec.severity === "high" ? "bg-destructive/10 text-destructive" : rec.severity === "medium" ? "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" : "bg-blue-500/10 text-blue-700 dark:text-blue-400"}`}
                  >
                    <strong>{rec.issue}:</strong> {rec.suggestion}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle>Generated Training Data</CardTitle>
              <CardDescription>
                Purpose: <span className="text-primary font-medium">{purposeLabel}</span>
                {dataset.metadata?.sourceFiles && dataset.metadata.sourceFiles.length > 1 && (
                  <span className="ml-2">• {dataset.metadata.sourceFiles.length} source files</span>
                )}
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="secondary">{getDatasetTypeLabel(config.datasetType)}</Badge>
              <Badge variant="default" className="bg-accent text-accent-foreground">
                {items.length} items
              </Badge>
              <Badge variant="outline" className="uppercase">
                {config.exportFormat}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-3">
              {items.slice(0, 20).map((item, index) => renderItem(item as DatasetItemType, index))}
            </div>
            {items.length > 20 && (
              <p className="mt-4 text-center text-sm text-muted-foreground">
                Showing 20 of {items.length} items. Download to see all.
              </p>
            )}
            {items.length === 0 && (
              <p className="text-center text-muted-foreground py-8">
                No items generated. Try a different dataset type or use PDFs with more content.
              </p>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {sampleItems.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Sample JSON Output Format</CardTitle>
            <CardDescription>This is the exact format your dataset will be exported in for AI training</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg bg-zinc-950 p-4 overflow-x-auto">
              <pre className="text-xs text-zinc-100 font-mono">
                <code>{JSON.stringify(sampleItems, null, 4)}</code>
              </pre>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack} className="gap-2 bg-transparent">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Configure
        </Button>
        <Button onClick={onExport} className="gap-2" disabled={items.length === 0}>
          Continue to Export
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
