"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, ArrowRight, FileText, Layers, Loader2, Info } from "lucide-react"
import type { DatasetConfig, ExtractedData } from "@/components/dataset-workspace"
import { PURPOSE_CONFIG, type DatasetType, type ExportFormat } from "@/lib/types"

interface ConfigureStepProps {
  extractedData: ExtractedData
  config: DatasetConfig
  onConfigChange: (config: DatasetConfig) => void
  onSubmit: () => void
  onBack: () => void
  isProcessing: boolean
}

const allDatasetTypes: { value: DatasetType; label: string; description: string; useCase: string }[] = [
  {
    value: "qa_pairs",
    label: "Q&A Pairs",
    description: "Question and answer pairs - great for chatbots and QA systems",
    useCase: "ChatGPT, Claude fine-tuning",
  },
  {
    value: "instruction_response",
    label: "Instruction-Response",
    description: "Alpaca/Stanford format for instruction tuning",
    useCase: "LLaMA, Mistral fine-tuning",
  },
  {
    value: "conversation",
    label: "Conversation",
    description: "Multi-turn chat format with user/assistant messages",
    useCase: "Chat model fine-tuning",
  },
  {
    value: "script_dialogue",
    label: "Script/Dialogue",
    description: "Screenplay and dialogue format for creative writing",
    useCase: "Script generation models",
  },
  {
    value: "mcq",
    label: "Multiple Choice",
    description: "MCQs with options and explanations",
    useCase: "Educational AI, quiz systems",
  },
  {
    value: "completion",
    label: "Text Completion",
    description: "Prompt-completion pairs for autoregressive training",
    useCase: "GPT-style models",
  },
  {
    value: "summarization",
    label: "Summarization",
    description: "Text with summary pairs",
    useCase: "Summarization models",
  },
  {
    value: "evaluation",
    label: "Evaluation Set",
    description: "Ground truth pairs for benchmarking models",
    useCase: "Model evaluation, testing",
  },
  {
    value: "raw_chunks",
    label: "Raw Chunks",
    description: "Plain text chunks with metadata for embeddings",
    useCase: "RAG systems, vector databases",
  },
]

const exportFormats: { value: ExportFormat; label: string; description: string }[] = [
  { value: "json", label: "JSON", description: "Standard JSON with multiple format options" },
  { value: "jsonl", label: "JSONL", description: "JSON Lines - most common for fine-tuning" },
  { value: "csv", label: "CSV", description: "Basic comma-separated values" },
  { value: "csv_metadata", label: "CSV + Metadata", description: "CSV with all metadata columns" },
  { value: "messages_array", label: "Messages Array", description: "OpenAI messages format" },
  { value: "chunked_vectors", label: "Chunked Vectors", description: "Vector DB ready format" },
]

export function ConfigureStep({
  extractedData,
  config,
  onConfigChange,
  onSubmit,
  onBack,
  isProcessing,
}: ConfigureStepProps) {
  const estimatedItems = Math.max(extractedData.chunks.length, extractedData.blocks.length)
  const purposeConfig = PURPOSE_CONFIG[config.purpose]

  // Filter dataset types based on selected purpose
  const recommendedTypes = allDatasetTypes.filter((t) => purposeConfig.recommendedDatasetTypes.includes(t.value))
  const otherTypes = allDatasetTypes.filter((t) => !purposeConfig.recommendedDatasetTypes.includes(t.value))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Document Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="text-lg">Document Analysis Complete</CardTitle>
              <CardDescription>
                {extractedData.fileNames.length} {extractedData.fileNames.length === 1 ? "file" : "files"} • Purpose:{" "}
                <span className="text-primary font-medium">{purposeConfig.label}</span>
              </CardDescription>
            </div>
            <div className="flex gap-4">
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.pageCount}</p>
                <p className="text-xs text-muted-foreground">Pages</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.chunks.length}</p>
                <p className="text-xs text-muted-foreground">Chunks</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{extractedData.blocks.length}</p>
                <p className="text-xs text-muted-foreground">Blocks</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">~{estimatedItems}</p>
                <p className="text-xs text-muted-foreground">Est. Items</p>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Configuration */}
        <Card>
          <CardHeader>
            <CardTitle>Dataset Configuration</CardTitle>
            <CardDescription>Choose format for your AI training data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <Label>Dataset Type</Label>
              <Select
                value={config.datasetType}
                onValueChange={(value) => onConfigChange({ ...config, datasetType: value as DatasetType })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {recommendedTypes.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-primary">Recommended</div>
                      {recommendedTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="py-1">
                            <div className="font-medium">{type.label}</div>
                            <div className="text-xs text-muted-foreground">{type.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}
                  {otherTypes.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Other Options</div>
                      {otherTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="py-1">
                            <div className="font-medium">{type.label}</div>
                            <div className="text-xs text-muted-foreground">{type.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2 rounded-md bg-primary/5 px-3 py-2 text-xs text-primary">
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                Best for: {allDatasetTypes.find((t) => t.value === config.datasetType)?.useCase}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Chunk Size</Label>
                <span className="text-sm text-muted-foreground">{config.chunkSize} tokens</span>
              </div>
              <Slider
                value={[config.chunkSize]}
                onValueChange={([value]) => onConfigChange({ ...config, chunkSize: value })}
                min={256}
                max={4096}
                step={128}
              />
              <p className="text-xs text-muted-foreground">Larger chunks = more context, smaller = more items</p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Chunk Overlap</Label>
                <span className="text-sm text-muted-foreground">{config.chunkOverlap} tokens</span>
              </div>
              <Slider
                value={[config.chunkOverlap]}
                onValueChange={([value]) => onConfigChange({ ...config, chunkOverlap: value })}
                min={0}
                max={512}
                step={32}
              />
              <p className="text-xs text-muted-foreground">Overlap helps maintain context between chunks</p>
            </div>

            <div className="space-y-3">
              <Label>Export Format</Label>
              <Select
                value={config.exportFormat}
                onValueChange={(value) => onConfigChange({ ...config, exportFormat: value as ExportFormat })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {exportFormats.map((format) => (
                    <SelectItem key={format.value} value={format.value}>
                      <div>
                        <div className="font-medium">{format.label}</div>
                        <div className="text-xs text-muted-foreground">{format.description}</div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Include Metadata</Label>
                  <p className="text-xs text-muted-foreground">Add source file, page, chunk info, token counts</p>
                </div>
                <Switch
                  checked={config.includeMetadata}
                  onCheckedChange={(checked) => onConfigChange({ ...config, includeMetadata: checked })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Preview */}
        <Card>
          <CardHeader>
            <CardTitle>Extracted Content Preview</CardTitle>
            <CardDescription>Real content from your PDFs</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="chunks">
              <TabsList className="w-full">
                <TabsTrigger value="chunks" className="flex-1 gap-2">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Chunks ({extractedData.chunks.length})
                </TabsTrigger>
                <TabsTrigger value="blocks" className="flex-1 gap-2">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  Blocks ({extractedData.blocks.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="chunks" className="mt-4 max-h-[400px] space-y-3 overflow-y-auto">
                {extractedData.chunks.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground py-8">No chunks extracted</p>
                ) : (
                  extractedData.chunks.slice(0, 10).map((chunk) => (
                    <div key={chunk.id} className="rounded-lg border border-border bg-secondary/30 p-3">
                      <div className="mb-2 flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">
                          {chunk.type}
                        </Badge>
                        <span className="text-xs text-muted-foreground">Page {chunk.page}</span>
                        <span className="text-xs text-muted-foreground">• {chunk.tokenCount} tokens</span>
                        {chunk.sourceFile && (
                          <Badge variant="outline" className="text-xs">
                            {chunk.sourceFile.slice(0, 20)}...
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-foreground line-clamp-3">{chunk.text}</p>
                    </div>
                  ))
                )}
                {extractedData.chunks.length > 10 && (
                  <p className="text-center text-xs text-muted-foreground">
                    +{extractedData.chunks.length - 10} more chunks...
                  </p>
                )}
              </TabsContent>

              <TabsContent value="blocks" className="mt-4 max-h-[400px] space-y-3 overflow-y-auto">
                {extractedData.blocks.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground py-8">No semantic blocks detected</p>
                ) : (
                  extractedData.blocks.slice(0, 10).map((block) => (
                    <div key={block.id} className="rounded-lg border border-border bg-secondary/30 p-3">
                      <div className="mb-2 flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs capitalize">
                          {block.type}
                        </Badge>
                        <span className="text-xs text-muted-foreground">Page {block.page}</span>
                        {block.sourceFile && (
                          <Badge variant="outline" className="text-xs">
                            {block.sourceFile.slice(0, 20)}...
                          </Badge>
                        )}
                      </div>
                      <h4 className="mb-1 font-medium text-foreground">{block.title}</h4>
                      <p className="text-sm text-muted-foreground line-clamp-2">{block.content}</p>
                    </div>
                  ))
                )}
                {extractedData.blocks.length > 10 && (
                  <p className="text-center text-xs text-muted-foreground">
                    +{extractedData.blocks.length - 10} more blocks...
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack} className="gap-2 bg-transparent">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Button>
        <Button onClick={onSubmit} disabled={isProcessing} className="gap-2">
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Generating Dataset...
            </>
          ) : (
            <>
              Generate Training Data
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
