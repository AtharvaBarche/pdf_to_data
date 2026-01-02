"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, MessageSquare, Film, BookOpen, FileText, Users, CheckSquare, ArrowRight } from "lucide-react"
import type { TrainingPurpose } from "@/lib/types"
import { PURPOSE_CONFIG } from "@/lib/types"
import type { ExtractedData } from "@/components/dataset-workspace"
import { cn } from "@/lib/utils"

interface PurposeStepProps {
  extractedData: ExtractedData
  onPurposeSelect: (purpose: TrainingPurpose) => void
  onBack: () => void
}

const iconMap = {
  MessageSquare,
  Film,
  BookOpen,
  FileText,
  Users,
  CheckSquare,
}

const purposes: { value: TrainingPurpose; config: (typeof PURPOSE_CONFIG)[TrainingPurpose] }[] = [
  { value: "qa_finetuning", config: PURPOSE_CONFIG.qa_finetuning },
  { value: "script_writing", config: PURPOSE_CONFIG.script_writing },
  { value: "rag_learning", config: PURPOSE_CONFIG.rag_learning },
  { value: "summarization", config: PURPOSE_CONFIG.summarization },
  { value: "dialogue_modeling", config: PURPOSE_CONFIG.dialogue_modeling },
  { value: "evaluation_sets", config: PURPOSE_CONFIG.evaluation_sets },
]

export function PurposeStep({ extractedData, onPurposeSelect, onBack }: PurposeStepProps) {
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Extraction Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Extraction Complete</CardTitle>
              <CardDescription>
                {extractedData.fileNames.length} {extractedData.fileNames.length === 1 ? "file" : "files"} processed
                successfully
              </CardDescription>
            </div>
            <div className="flex gap-4">
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.fileNames.length}</p>
                <p className="text-xs text-muted-foreground">Files</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.pageCount}</p>
                <p className="text-xs text-muted-foreground">Pages</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.chunks.length}</p>
                <p className="text-xs text-muted-foreground">Chunks</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">{formatFileSize(extractedData.totalSize)}</p>
                <p className="text-xs text-muted-foreground">Total Size</p>
              </div>
            </div>
          </div>
        </CardHeader>
        {extractedData.fileNames.length > 1 && (
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {extractedData.fileNames.map((name, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {name}
                </Badge>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Purpose Selection */}
      <Card>
        <CardHeader>
          <CardTitle>What do you want to train?</CardTitle>
          <CardDescription>
            Select the purpose of your training data. This will optimize the extraction pipeline for your use case.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {purposes.map(({ value, config }) => {
              const Icon = iconMap[config.icon as keyof typeof iconMap] || MessageSquare

              return (
                <button
                  key={value}
                  onClick={() => onPurposeSelect(value)}
                  className={cn(
                    "group relative flex flex-col items-start gap-3 rounded-xl border-2 border-border p-4 text-left transition-all",
                    "hover:border-primary hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                  )}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{config.label}</h3>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{config.description}</p>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1">
                    {config.features.slice(0, 2).map((feature, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                  <ArrowRight
                    className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Back button */}
      <div className="flex justify-start">
        <Button variant="outline" onClick={onBack} className="gap-2 bg-transparent">
          <ArrowLeft className="h-4 w-4" />
          Back to Upload
        </Button>
      </div>
    </div>
  )
}
