"use client"

import { useState, useCallback, useEffect } from "react"
import { UploadStep } from "@/components/steps/upload-step"
import { PurposeStep } from "@/components/steps/purpose-step"
import { DataCleaningStep } from "@/components/steps/data-cleaning-step"
import { ConfigureStep } from "@/components/steps/configure-step"
import { PreviewStep } from "@/components/steps/preview-step"
import { ExportStep } from "@/components/steps/export-step"
import { WorkspaceHeader } from "@/components/workspace-header"
import { StepIndicator } from "@/components/step-indicator"
import { extractPDFContent, mergeExtractions, type PDFExtractionResult } from "@/lib/pdf-processor"
import { generateDataset } from "@/lib/dataset-generator"
import type {
  UploadedFile,
  GeneratedDataset,
  GenerationConfig,
  TrainingPurpose,
  TextChunk,
  ContentBlock,
  QuantitativeQuestion,
  CleaningReport,
} from "@/lib/types"
import { AlertCircle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export type DatasetConfig = GenerationConfig

export type ExtractedData = {
  fileNames: string[]
  totalSize: number
  pageCount: number
  totalText: string
  chunks: TextChunk[]
  blocks: ContentBlock[]
}

export type { GeneratedDataset }

export function DatasetWorkspace() {
  const [currentStep, setCurrentStep] = useState(1)
  const [useQuantitativeMode, setUseQuantitativeMode] = useState(false)
  const [quantitativeQuestions, setQuantitativeQuestions] = useState<QuantitativeQuestion[]>([])
  const [cleaningReport, setCleaningReport] = useState<CleaningReport | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null)
  const [config, setConfig] = useState<DatasetConfig>({
    purpose: "qa_finetuning",
    datasetType: "qa_pairs",
    chunkSize: 1000,
    chunkOverlap: 200,
    exportFormat: "json",
    llmEnhance: false,
    includeMetadata: true,
  })
  const [generatedDataset, setGeneratedDataset] = useState<GeneratedDataset | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStatus, setProcessingStatus] = useState("")
  const [processingProgress, setProcessingProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [criticalError, setCriticalError] = useState<string | null>(null)

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error("Global error:", event.error)
      setCriticalError("An unexpected error occurred. Please refresh the page and try again.")
    }

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled rejection:", event.reason)
      if (isProcessing) {
        setError("An unexpected error occurred during processing. Please try again.")
        setIsProcessing(false)
      }
    }

    window.addEventListener("error", handleError)
    window.addEventListener("unhandledrejection", handleUnhandledRejection)

    return () => {
      window.removeEventListener("error", handleError)
      window.removeEventListener("unhandledrejection", handleUnhandledRejection)
    }
  }, [isProcessing])

  const handleFilesUpload = useCallback(async (files: File[]) => {
    if (files.length === 0) return

    setError(null)
    setIsProcessing(true)
    setProcessingProgress(0)

    // Initialize uploaded files state
    const initialFiles: UploadedFile[] = files.map((file, idx) => ({
      id: `file-${Date.now()}-${idx}`,
      file,
      name: file.name,
      size: file.size,
      status: "pending" as const,
      progress: 0,
    }))
    setUploadedFiles(initialFiles)

    const extractions: PDFExtractionResult[] = []
    const updatedFiles = [...initialFiles]

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const fileState = updatedFiles[i]

        setProcessingStatus(`Processing ${file.name} (${i + 1}/${files.length})...`)
        fileState.status = "processing"
        setUploadedFiles([...updatedFiles])

        try {
          const result = await extractPDFContent(file, (progress, status) => {
            fileState.progress = progress
            setUploadedFiles([...updatedFiles])

            // Calculate overall progress
            const baseProgress = (i / files.length) * 100
            const fileProgress = (progress / 100) * (100 / files.length)
            setProcessingProgress(baseProgress + fileProgress)
            setProcessingStatus(`${file.name}: ${status}`)
          })

          if (result) {
            extractions.push(result)
            fileState.status = "completed"
            fileState.extractedData = {
              fileName: result.fileName,
              fileSize: result.fileSize,
              pageCount: result.pageCount,
              totalText: result.totalText,
              chunks: result.chunks,
              blocks: result.blocks,
            }
          }
        } catch (fileError) {
          console.error(`Error processing ${file.name}:`, fileError)
          fileState.status = "error"
          fileState.error = fileError instanceof Error ? fileError.message : "Failed to process file"
        }

        setUploadedFiles([...updatedFiles])
      }

      // Check if any files were successfully processed
      const successfulExtractions = extractions.filter((e) => e)
      if (successfulExtractions.length === 0) {
        throw new Error("No files could be processed successfully. Please check your PDF files and try again.")
      }

      // Merge all extractions
      const merged = mergeExtractions(successfulExtractions)

      if (merged.chunks.length === 0 && merged.totalText.length < 100) {
        throw new Error("Could not extract meaningful text from the uploaded PDFs.")
      }

      setExtractedData({
        fileNames: merged.fileNames,
        totalSize: files.reduce((sum, f) => sum + f.size, 0),
        pageCount: merged.totalPages,
        totalText: merged.totalText,
        chunks: merged.chunks,
        blocks: merged.blocks,
      })

      setProcessingProgress(100)
      setCurrentStep(2)
    } catch (err) {
      console.error("PDF extraction error:", err)
      const errorMessage = err instanceof Error ? err.message : "Failed to extract PDFs. Please try again."
      setError(errorMessage)
      setProcessingStatus("")
    } finally {
      setIsProcessing(false)
    }
  }, [])

  const handlePurposeSelect = useCallback((purpose: TrainingPurpose) => {
    setConfig((prev) => ({ ...prev, purpose }))
    setCurrentStep(3)
  }, [])

  const handleConfigSubmit = useCallback(async () => {
    if (!extractedData) {
      setError("No extracted data available. Please upload PDFs first.")
      return
    }

    setIsProcessing(true)
    setProcessingStatus("Generating dataset...")
    setProcessingProgress(0)
    setError(null)

    try {
      const progressInterval = setInterval(() => {
        setProcessingProgress((prev) => Math.min(prev + 20, 80))
      }, 200)

      let dataset: GeneratedDataset
      try {
        dataset = generateDataset(extractedData.chunks, extractedData.blocks, config, extractedData.fileNames)
      } catch (genError) {
        clearInterval(progressInterval)
        throw new Error(`Dataset generation failed: ${genError instanceof Error ? genError.message : "Unknown error"}`)
      }

      clearInterval(progressInterval)
      setProcessingProgress(100)

      if (!dataset || !dataset.items || dataset.items.length === 0) {
        throw new Error(
          "No training data could be generated from these documents. Try a different dataset type or use PDFs with more content.",
        )
      }

      setGeneratedDataset(dataset)
      setCurrentStep(4)
    } catch (err) {
      console.error("Dataset generation error:", err)
      const errorMessage = err instanceof Error ? err.message : "Failed to generate dataset. Please try again."
      setError(errorMessage)
      setProcessingStatus("")
    } finally {
      setIsProcessing(false)
    }
  }, [extractedData, config])

  const handleExport = useCallback(() => {
    setCurrentStep(5)
  }, [])

  const handleReset = useCallback(() => {
    setCurrentStep(1)
    setUploadedFiles([])
    setExtractedData(null)
    setGeneratedDataset(null)
    setProcessingProgress(0)
    setProcessingStatus("")
    setError(null)
    setConfig({
      purpose: "qa_finetuning",
      datasetType: "qa_pairs",
      chunkSize: 1000,
      chunkOverlap: 200,
      exportFormat: "json",
      llmEnhance: false,
      includeMetadata: true,
    })
    setUseQuantitativeMode(false)
    setQuantitativeQuestions([])
    setCleaningReport(null)
  }, [])

  const handleQuantitativeClean = useCallback((questions: QuantitativeQuestion[], report: CleaningReport) => {
    setQuantitativeQuestions(questions)
    setCleaningReport(report)

    // Set purpose to quantitative_questions
    setConfig((prev) => ({
      ...prev,
      purpose: "quantitative_questions",
      datasetType: "quantitative_questions",
    }))

    // Convert quantitative questions to extracted data format
    const chunks: TextChunk[] = questions.map((q, idx) => ({
      id: q.id,
      text: `${q.question}\n${q.options.map((opt, i) => `${String.fromCharCode(97 + i)}) ${opt}`).join("\n")}${q.answer ? `\nAnswer: ${q.answer}` : ""}`,
      type: "paragraph" as const,
      page: q.source_page || 1,
      startLine: 0,
      endLine: 1,
      tokenCount: Math.ceil((q.question.length + (q.answer?.length || 0)) / 4),
      sourceFile: "cleaned_questions",
    }))

    setExtractedData({
      fileNames: ["quantitative_questions.txt"],
      totalSize: 0,
      pageCount: 1,
      totalText: questions.map((q) => q.question).join("\n"),
      chunks,
      blocks: [],
    })

    setCurrentStep(3)
  }, [])

  if (criticalError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">Something went wrong</h2>
          <p className="text-muted-foreground">{criticalError}</p>
          <Button onClick={() => window.location.reload()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh Page
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <WorkspaceHeader onReset={handleReset} />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <StepIndicator currentStep={currentStep} />

        {error && (
          <div className="mt-6 mx-auto max-w-2xl rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1">
                <h4 className="font-medium text-destructive">Error Processing Files</h4>
                <p className="mt-1 text-sm text-destructive/90">{error}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  className="mt-3 bg-transparent border-destructive/50 text-destructive hover:bg-destructive/10"
                >
                  Try Again
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8">
          {currentStep === 1 && (
            <>
              {!useQuantitativeMode ? (
                <UploadStep
                  onFilesUpload={handleFilesUpload}
                  isProcessing={isProcessing}
                  uploadedFiles={uploadedFiles}
                  processingStatus={processingStatus}
                  processingProgress={processingProgress}
                  onSwitchToQuantitative={() => setUseQuantitativeMode(true)}
                />
              ) : (
                <DataCleaningStep onComplete={handleQuantitativeClean} onBack={() => setUseQuantitativeMode(false)} />
              )}
            </>
          )}

          {currentStep === 2 && extractedData && (
            <PurposeStep
              extractedData={extractedData}
              onPurposeSelect={handlePurposeSelect}
              onBack={() => setCurrentStep(1)}
            />
          )}

          {currentStep === 3 && extractedData && (
            <ConfigureStep
              extractedData={extractedData}
              config={config}
              onConfigChange={setConfig}
              onSubmit={handleConfigSubmit}
              onBack={() => setCurrentStep(useQuantitativeMode ? 1 : 2)}
              isProcessing={isProcessing}
            />
          )}

          {currentStep === 4 && generatedDataset && (
            <PreviewStep
              dataset={generatedDataset}
              config={config}
              onExport={handleExport}
              onBack={() => setCurrentStep(3)}
            />
          )}

          {currentStep === 5 && generatedDataset && extractedData && (
            <ExportStep
              dataset={generatedDataset}
              config={config}
              fileNames={extractedData.fileNames}
              onReset={handleReset}
            />
          )}
        </div>
      </main>
    </div>
  )
}
