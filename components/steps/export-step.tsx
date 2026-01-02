"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import {
  CheckCircle2,
  Download,
  Copy,
  ExternalLink,
  RotateCcw,
  FileJson,
  FileSpreadsheet,
  Info,
  Loader2,
  FileText,
  Database,
  Split,
} from "lucide-react"
import type { DatasetConfig, GeneratedDataset } from "@/components/dataset-workspace"
import { exportDataset, exportDatasetWithFormat } from "@/lib/dataset-generator"
import type { JsonFormatType, ExportFormat } from "@/lib/types"
import { PURPOSE_CONFIG } from "@/lib/types"

interface ExportStepProps {
  dataset: GeneratedDataset
  config: DatasetConfig
  fileNames: string[]
  onReset: () => void
}

const jsonFormatOptions: { value: JsonFormatType; label: string; description: string; platforms: string[] }[] = [
  {
    value: "standard",
    label: "Standard JSON",
    description: "Clean JSON array with id, question, answer, source_page, chunk_id, token_count",
    platforms: ["Custom Training", "General Purpose"],
  },
  {
    value: "openai",
    label: "OpenAI Fine-tuning",
    description: "Messages format compatible with OpenAI's fine-tuning API",
    platforms: ["GPT-3.5", "GPT-4"],
  },
  {
    value: "anthropic",
    label: "Anthropic Claude",
    description: "Human/Assistant format for Claude fine-tuning",
    platforms: ["Claude"],
  },
  {
    value: "alpaca",
    label: "Alpaca/LLaMA",
    description: "Instruction, input, output format for LLaMA-style models",
    platforms: ["LLaMA", "Vicuna", "Alpaca"],
  },
  {
    value: "sharegpt",
    label: "ShareGPT",
    description: "Conversation format used by many open-source training scripts",
    platforms: ["Axolotl", "LLaMA-Factory"],
  },
  {
    value: "huggingface",
    label: "Hugging Face Dataset",
    description: "Standard HF datasets format with metadata",
    platforms: ["Transformers", "TRL"],
  },
  {
    value: "chatml",
    label: "ChatML",
    description: "Chat Markup Language format with system/user/assistant roles",
    platforms: ["Mistral", "OpenChat"],
  },
]

const exportFormatIcons: Record<ExportFormat, typeof FileJson> = {
  json: FileJson,
  jsonl: FileText,
  csv: FileSpreadsheet,
  csv_metadata: FileSpreadsheet,
  messages_array: FileJson,
  chunked_vectors: Database,
  openai_finetune: FileJson,
  llama_finetune: FileJson,
  mistral_finetune: FileJson,
  generic_instruct: FileJson,
  txt_chunks: FileText,
}

export function ExportStep({ dataset, config, fileNames, onReset }: ExportStepProps) {
  const [copied, setCopied] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [selectedJsonFormat, setSelectedJsonFormat] = useState<JsonFormatType>("standard")
  const [activeTab, setActiveTab] = useState<"download" | "preview">("download")
  const [enableSplit, setEnableSplit] = useState(false)
  const [splitRatio, setSplitRatio] = useState(90) // 90% train, 10% test
  const [enableZip, setEnableZip] = useState(false)
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>(config.exportFormat)

  const getExportFileName = useCallback(
    (suffix = "") => {
      const baseName = fileNames.length === 1 ? fileNames[0].replace(".pdf", "") : `merged_${fileNames.length}_files`
      const formatSuffix = selectedFormat === "json" ? `_${selectedJsonFormat}` : ""

      let extension = "json"
      if (selectedFormat === "csv" || selectedFormat === "csv_metadata") {
        extension = "csv"
      } else if (
        selectedFormat === "jsonl" ||
        selectedFormat === "openai_finetune" ||
        selectedFormat === "llama_finetune" ||
        selectedFormat === "mistral_finetune" ||
        selectedFormat === "generic_instruct"
      ) {
        extension = "jsonl"
      } else if (selectedFormat === "txt_chunks") {
        extension = "txt"
      }

      const splitSuffix = suffix || (enableSplit ? "_split" : "")
      const zipExt = enableZip ? ".zip" : ""

      return `${baseName}_${config.datasetType}${formatSuffix}${splitSuffix}.${extension}${zipExt}`
    },
    [fileNames, selectedFormat, config.datasetType, selectedJsonFormat, enableSplit, enableZip],
  )

  const getExportContent = useCallback(
    (items?: typeof dataset.items) => {
      try {
        const dataToExport = items ? { ...dataset, items } : dataset

        if (selectedFormat === "json") {
          return exportDatasetWithFormat(dataToExport, selectedJsonFormat)
        }
        return exportDataset(dataToExport, selectedFormat)
      } catch (error) {
        console.error("Export error:", error)
        return "[]"
      }
    },
    [dataset, selectedFormat, selectedJsonFormat],
  )

  const splitDataset = useCallback(() => {
    const ratio = splitRatio / 100
    const shuffled = [...dataset.items].sort(() => Math.random() - 0.5)
    const splitIndex = Math.floor(shuffled.length * ratio)

    return {
      train: shuffled.slice(0, splitIndex),
      test: shuffled.slice(splitIndex),
    }
  }, [dataset.items, splitRatio])

  const handleDownload = useCallback(async () => {
    if (isDownloading) return

    setIsDownloading(true)

    try {
      if (enableSplit) {
        // Download train and test files separately
        const { train, test } = splitDataset()

        // Download train file
        const trainContent = getExportContent(train)
        downloadFile(trainContent, getExportFileName("_train"))

        // Download test file after a short delay
        setTimeout(() => {
          const testContent = getExportContent(test)
          downloadFile(testContent, getExportFileName("_test"))
        }, 300)
      } else {
        // Single file download
        const content = getExportContent()

        const sizeBytes = new Blob([content]).size
        const sizeMB = sizeBytes / (1024 * 1024)

        if (sizeMB > 100) {
          // Split into chunks
          const chunkSize = Math.ceil(dataset.items.length / Math.ceil(sizeMB / 100))
          let chunkIndex = 0

          for (let i = 0; i < dataset.items.length; i += chunkSize) {
            const chunkItems = dataset.items.slice(i, i + chunkSize)
            const chunkContent = getExportContent(chunkItems)
            downloadFile(chunkContent, getExportFileName(`_part${chunkIndex + 1}`))
            chunkIndex++
            await new Promise((resolve) => setTimeout(resolve, 300))
          }
        } else {
          downloadFile(content, getExportFileName())
        }
      }

      setDownloaded(true)
      setTimeout(() => setDownloaded(false), 2000)
    } catch (error) {
      console.error("Download failed:", error)
    } finally {
      setIsDownloading(false)
    }
  }, [getExportContent, getExportFileName, isDownloading, enableSplit, splitDataset, dataset.items])

  const downloadFile = (content: string, filename: string) => {
    const isCsv = filename.endsWith(".csv")
    const isTxt = filename.endsWith(".txt")
    const mimeType = isCsv
      ? "text/csv;charset=utf-8"
      : isTxt
        ? "text/plain;charset=utf-8"
        : "application/json;charset=utf-8"
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)

    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.style.display = "none"
    document.body.appendChild(a)
    a.click()

    setTimeout(() => {
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }, 100)
  }

  const handleCopy = useCallback(async () => {
    try {
      const content = getExportContent()

      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content)
      } else {
        const textArea = document.createElement("textarea")
        textArea.value = content
        textArea.style.position = "fixed"
        textArea.style.left = "-999999px"
        textArea.style.top = "-999999px"
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand("copy")
        document.body.removeChild(textArea)
      }

      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error("Copy failed:", error)
    }
  }, [getExportContent])

  const selectedFormatInfo = jsonFormatOptions.find((f) => f.value === selectedJsonFormat)
  const exportContent = getExportContent()
  const sizeKB = (new Blob([exportContent]).size / 1024).toFixed(1)
  const sizeMB = (new Blob([exportContent]).size / (1024 * 1024)).toFixed(2)
  const items = dataset?.items || []
  const purposeLabel = PURPOSE_CONFIG[config.purpose]?.label || config.purpose
  const FormatIcon = exportFormatIcons[selectedFormat] || FileJson

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="border-accent/50">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
            <CheckCircle2 className="h-8 w-8 text-accent" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl">Fine-Tuning Dataset Ready!</CardTitle>
          <CardDescription>
            {fileNames.length} {fileNames.length === 1 ? "file" : "files"} processed for{" "}
            <span className="text-primary font-medium">{purposeLabel}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 rounded-lg bg-secondary/50 p-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{items.length}</p>
              <p className="text-xs text-muted-foreground">Training Items</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">
                {Number.parseFloat(sizeMB) > 1 ? `${sizeMB}MB` : `${sizeKB}KB`}
              </p>
              <p className="text-xs text-muted-foreground">File Size</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">
                {
                  items.filter((item) => {
                    const inst = item.question || item.instruction || item.prompt
                    const resp = item.answer || item.output || item.completion
                    return inst && resp && String(inst).length > 10 && String(resp).length > 20
                  }).length
                }
              </p>
              <p className="text-xs text-muted-foreground">Valid Items</p>
            </div>
          </div>

          {/* Source files */}
          {fileNames.length > 1 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Source Files</Label>
              <div className="flex flex-wrap gap-2">
                {fileNames.map((name, idx) => (
                  <Badge key={`source-file-${idx}`} variant="secondary" className="text-xs">
                    {name.length > 25 ? name.slice(0, 22) + "..." : name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "download" | "preview")}>
            <TabsList className="w-full">
              <TabsTrigger value="download" className="flex-1">
                Export Options
              </TabsTrigger>
              <TabsTrigger value="preview" className="flex-1">
                Preview Output
              </TabsTrigger>
            </TabsList>

            <TabsContent value="download" className="space-y-4 mt-4">
              {/* Fine-Tuning Format Selector */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Fine-Tuning Format</Label>
                <Select value={selectedFormat} onValueChange={(v) => setSelectedFormat(v as ExportFormat)}>
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Choose format" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai_finetune">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">OpenAI Fine-Tuning (JSONL)</span>
                        <span className="text-xs text-muted-foreground">GPT-3.5, GPT-4</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="llama_finetune">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">Llama 3 / Mistral (JSONL)</span>
                        <span className="text-xs text-muted-foreground">LLaMA, Mistral, Qwen</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="generic_instruct">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">Generic Instruction-Response (JSONL)</span>
                        <span className="text-xs text-muted-foreground">Universal format</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="json">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">JSON (Multi-format)</span>
                        <span className="text-xs text-muted-foreground">OpenAI, Alpaca, ChatML, etc.</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="csv">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">CSV (Simple)</span>
                        <span className="text-xs text-muted-foreground">Easy to review</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="txt_chunks">
                      <div className="flex flex-col items-start">
                        <span className="font-medium">TXT (Raw Chunks)</span>
                        <span className="text-xs text-muted-foreground">Plain text separated by ---</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>

                {selectedFormat === "openai_finetune" && (
                  <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-3">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">
                      Ready for OpenAI's fine-tuning API. Each line contains messages with system, user, and assistant
                      roles.
                    </p>
                  </div>
                )}

                {(selectedFormat === "llama_finetune" || selectedFormat === "mistral_finetune") && (
                  <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-3">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">
                      Compatible with LLaMA-Factory, Axolotl, and other open-source training frameworks.
                    </p>
                  </div>
                )}
              </div>

              {/* JSON Sub-Format Selector */}
              {selectedFormat === "json" && (
                <div className="space-y-3">
                  <Label className="text-sm font-medium">JSON Sub-Format</Label>
                  <Select value={selectedJsonFormat} onValueChange={(v) => setSelectedJsonFormat(v as JsonFormatType)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Choose format" />
                    </SelectTrigger>
                    <SelectContent>
                      {jsonFormatOptions.map((format) => (
                        <SelectItem key={format.value} value={format.value}>
                          <div className="flex flex-col items-start">
                            <span className="font-medium">{format.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedFormatInfo && (
                    <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-3">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="text-sm">
                        <p className="text-muted-foreground">{selectedFormatInfo.description}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {selectedFormatInfo.platforms.map((platform, idx) => (
                            <Badge key={`platform-${idx}`} variant="secondary" className="text-xs">
                              {platform}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Train/Test Split Option */}
              <div className="space-y-4 rounded-lg border border-border p-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Split className="h-4 w-4 text-primary" aria-hidden="true" />
                      <Label htmlFor="split-toggle" className="text-sm font-medium cursor-pointer">
                        Split into Train/Test Sets
                      </Label>
                    </div>
                    <p className="text-xs text-muted-foreground">Automatically split dataset for evaluation</p>
                  </div>
                  <Switch id="split-toggle" checked={enableSplit} onCheckedChange={setEnableSplit} />
                </div>

                {enableSplit && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Train: {splitRatio}%</Label>
                      <Label className="text-xs text-muted-foreground">Test: {100 - splitRatio}%</Label>
                    </div>
                    <Slider
                      value={[splitRatio]}
                      onValueChange={(v) => setSplitRatio(v[0])}
                      min={70}
                      max={95}
                      step={5}
                      className="w-full"
                    />
                    <p className="text-xs text-muted-foreground text-center">
                      Train: {Math.floor((items.length * splitRatio) / 100)} items | Test:{" "}
                      {items.length - Math.floor((items.length * splitRatio) / 100)} items
                    </p>
                  </div>
                )}
              </div>

              {/* Auto-chunking Warning */}
              {Number.parseFloat(sizeMB) > 100 && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 p-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <p className="text-sm text-amber-900 dark:text-amber-200">
                    File size exceeds 100MB. Dataset will be automatically split into multiple parts for download.
                  </p>
                </div>
              )}

              {/* File Info */}
              <div className="rounded-lg border border-border p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FormatIcon className="h-8 w-8 text-primary" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-foreground">{getExportFileName()}</p>
                      <div className="mt-1 flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">
                          {getDatasetTypeLabel(config.datasetType)}
                        </Badge>
                        {config.includeMetadata && (
                          <Badge variant="outline" className="text-xs">
                            With Metadata
                          </Badge>
                        )}
                        {enableSplit && (
                          <Badge variant="outline" className="text-xs">
                            Train/Test Split
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-3">
                <Button
                  onClick={handleDownload}
                  size="lg"
                  className="gap-2"
                  disabled={isDownloading || items.length === 0}
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Preparing...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {downloaded ? "Downloaded!" : enableSplit ? "Download Train & Test" : "Download Dataset"}
                    </>
                  )}
                </Button>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2 bg-transparent"
                    onClick={handleCopy}
                    disabled={items.length === 0}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    {copied ? "Copied!" : "Copy to Clipboard"}
                  </Button>
                  <Button variant="outline" className="flex-1 gap-2 bg-transparent" asChild>
                    <a href="https://huggingface.co/new-dataset" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      Upload to HF
                    </a>
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="preview" className="mt-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Output Preview</Label>
                <pre className="max-h-64 overflow-auto rounded-lg bg-zinc-950 p-4 text-xs text-zinc-100 font-mono">
                  <code>
                    {exportContent.slice(0, 2000)}
                    {exportContent.length > 2000 ? "\n\n... (truncated)" : ""}
                  </code>
                </pre>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Usage Guide */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">How to Use This Dataset</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {selectedFormat === "openai_finetune" && (
              <>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    1
                  </span>
                  <span>Upload to OpenAI fine-tuning dashboard or use the API</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    2
                  </span>
                  <span>
                    Run:{" "}
                    <code className="rounded bg-secondary px-1 py-0.5 text-xs font-mono">
                      openai api fine_tunes.create -t dataset.jsonl
                    </code>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    3
                  </span>
                  <span>Dataset includes safety cleaning and quality validation</span>
                </li>
              </>
            )}
            {(selectedFormat === "llama_finetune" || selectedFormat === "mistral_finetune") && (
              <>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    1
                  </span>
                  <span>Use with LLaMA-Factory, Axolotl, or similar training frameworks</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    2
                  </span>
                  <span>Compatible with LoRA/QLoRA fine-tuning scripts</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    3
                  </span>
                  <span>JSON validation ensures proper formatting</span>
                </li>
              </>
            )}
            {selectedFormat === "generic_instruct" && (
              <>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    1
                  </span>
                  <span>Universal format compatible with most training platforms</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    2
                  </span>
                  <span>Works with custom training scripts and pipelines</span>
                </li>
              </>
            )}
            {enableSplit && (
              <li className="flex items-start gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/70 text-xs font-medium text-accent-foreground">
                  ✓
                </span>
                <span>
                  <strong>Train/Test Split:</strong> Use training set for fine-tuning and test set for evaluation
                </span>
              </li>
            )}
          </ul>
        </CardContent>
      </Card>

      <div className="flex justify-center">
        <Button variant="ghost" onClick={onReset} className="gap-2">
          <RotateCcw className="h-4 w-4" />
          Start Over
        </Button>
      </div>
    </div>
  )
}

function getDatasetTypeLabel(type: string) {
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

function getExportFormatLabel(format: ExportFormat) {
  const labels: Record<ExportFormat, string> = {
    json: "JSON",
    jsonl: "JSONL",
    csv: "CSV",
    csv_metadata: "CSV + Metadata",
    messages_array: "Messages Array",
    chunked_vectors: "Chunked Vectors",
    openai_finetune: "OpenAI Fine-Tuning",
    llama_finetune: "Llama Fine-Tuning",
    mistral_finetune: "Mistral Fine-Tuning",
    generic_instruct: "Generic Instruction",
    txt_chunks: "TXT Chunks",
  }
  return labels[format] || format
}
