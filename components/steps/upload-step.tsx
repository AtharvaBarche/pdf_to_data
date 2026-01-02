"use client"

import type React from "react"
import { useState, useRef, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Upload, FileText, AlertCircle, CheckCircle2, Loader2, X, Files, Plus, BookOpen } from "lucide-react"
import { cn } from "@/lib/utils"
import type { UploadedFile } from "@/lib/types"

interface UploadStepProps {
  onFilesUpload: (files: File[]) => void
  isProcessing: boolean
  uploadedFiles: UploadedFile[]
  processingStatus?: string
  processingProgress?: number
  onSwitchToQuantitative?: () => void
}

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100MB
const MAX_FILES = 10

export function UploadStep({
  onFilesUpload,
  isProcessing,
  uploadedFiles,
  processingStatus = "",
  processingProgress = 0,
  onSwitchToQuantitative,
}: UploadStepProps) {
  const [error, setError] = useState<string | null>(null)
  const [isDragActive, setIsDragActive] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const validateFiles = useCallback((files: FileList | File[], existingFiles: File[]): File[] => {
    setError(null)
    const validFiles: File[] = []
    const fileArray = Array.from(files)

    if (fileArray.length === 0) {
      setError("No files selected. Please choose PDF files.")
      return []
    }

    const totalFiles = existingFiles.length + fileArray.length
    if (totalFiles > MAX_FILES) {
      setError(
        `Maximum ${MAX_FILES} files allowed. You have ${existingFiles.length} files and tried to add ${fileArray.length} more.`,
      )
      return []
    }

    for (const file of fileArray) {
      const isPDF = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
      if (!isPDF) {
        setError(`"${file.name}" is not a PDF file. Only PDF files are supported.`)
        continue
      }

      if (file.size > MAX_FILE_SIZE) {
        const sizeMB = (file.size / (1024 * 1024)).toFixed(1)
        setError(`"${file.name}" (${sizeMB}MB) exceeds the 100MB limit.`)
        continue
      }

      if (file.size === 0) {
        setError(`"${file.name}" is empty.`)
        continue
      }

      const isDuplicate = existingFiles.some(
        (existingFile) => existingFile.name === file.name && existingFile.size === file.size,
      )
      if (isDuplicate) {
        setError(`"${file.name}" has already been added.`)
        continue
      }

      validFiles.push(file)
    }

    return validFiles
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragActive(false)

      if (isProcessing) return

      const files = validateFiles(e.dataTransfer?.files || [], pendingFiles)
      if (files.length > 0) {
        setPendingFiles((prev) => [...prev, ...files])
      }
    },
    [validateFiles, pendingFiles, isProcessing],
  )

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragActive(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragActive(false)
  }, [])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = validateFiles(e.target.files || [], pendingFiles)
      if (files.length > 0) {
        setPendingFiles((prev) => [...prev, ...files])
      }
      if (inputRef.current) {
        inputRef.current.value = ""
      }
    },
    [validateFiles, pendingFiles],
  )

  const handleClick = useCallback(() => {
    if (!isProcessing && inputRef.current) {
      inputRef.current.click()
    }
  }, [isProcessing])

  const handleRemoveFile = useCallback((index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index))
    setError(null)
  }, [])

  const handleStartProcessing = useCallback(() => {
    if (pendingFiles.length > 0) {
      onFilesUpload(pendingFiles)
      setPendingFiles([])
    }
  }, [pendingFiles, onFilesUpload])

  const handleAddMoreFiles = useCallback(() => {
    if (inputRef.current && !isProcessing) {
      inputRef.current.click()
    }
  }, [isProcessing])

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const totalSize = pendingFiles.reduce((sum, f) => sum + f.size, 0)
  const remainingSlots = MAX_FILES - pendingFiles.length

  return (
    <div className="space-y-4">
      {/* Mode selection tabs */}
      <div className="flex gap-2">
        <Button variant="default" className="gap-2">
          <Files className="h-4 w-4" />
          PDF Upload
        </Button>
        {onSwitchToQuantitative && (
          <Button variant="outline" onClick={onSwitchToQuantitative} className="gap-2 bg-transparent">
            <BookOpen className="h-4 w-4" />
            Clean Quantitative Questions
          </Button>
        )}
      </div>

      <Card className="mx-auto max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Upload Your PDFs</CardTitle>
          <CardDescription>
            Upload up to {MAX_FILES} PDF files (max 100MB each). We will extract and merge text for AI training.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            role="button"
            tabIndex={isProcessing ? -1 : 0}
            aria-label="Upload PDF files"
            aria-disabled={isProcessing}
            onClick={handleClick}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                handleClick()
              }
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={cn(
              "relative cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50 hover:bg-secondary/50",
              isProcessing && "pointer-events-none opacity-60",
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handleInputChange}
              className="hidden"
              disabled={isProcessing}
              aria-label="Choose PDF files"
            />

            {isProcessing ? (
              <div className="space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Processing PDFs...</p>
                  <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
                    {processingStatus}
                  </p>
                </div>
                <Progress value={processingProgress} className="mx-auto max-w-xs" aria-label="Processing progress" />
                <p className="text-xs text-muted-foreground">{Math.round(processingProgress)}% complete</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Files className="h-8 w-8 text-primary" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    {isDragActive ? "Drop your PDFs here" : "Drag & drop PDFs here"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    or click to browse (up to {MAX_FILES} files, max 100MB each)
                  </p>
                </div>
                <Button variant="outline" size="sm" type="button" tabIndex={-1}>
                  Browse Files
                </Button>
              </div>
            )}
          </div>

          {/* Pending files list */}
          {pendingFiles.length > 0 && !isProcessing && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-foreground">
                  Selected Files ({pendingFiles.length}/{MAX_FILES})
                </h4>
                <span className="text-xs text-muted-foreground">Total: {formatFileSize(totalSize)}</span>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {pendingFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${file.size}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRemoveFile(index)
                      }}
                      className="h-8 w-8 shrink-0"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                {remainingSlots > 0 && (
                  <Button
                    variant="outline"
                    onClick={handleAddMoreFiles}
                    className="flex-1 gap-2 bg-transparent"
                    disabled={isProcessing}
                  >
                    <Plus className="h-4 w-4" />
                    Add More Files ({remainingSlots} remaining)
                  </Button>
                )}
                <Button onClick={handleStartProcessing} className="flex-1 gap-2">
                  <Upload className="h-4 w-4" />
                  Process {pendingFiles.length} {pendingFiles.length === 1 ? "File" : "Files"}
                </Button>
              </div>
            </div>
          )}

          {/* Processing files status */}
          {uploadedFiles.length > 0 && isProcessing && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-foreground">Processing Status</h4>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {uploadedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {file.status === "completed" ? (
                        <CheckCircle2 className="h-5 w-5 text-accent shrink-0" aria-hidden="true" />
                      ) : file.status === "error" ? (
                        <AlertCircle className="h-5 w-5 text-destructive shrink-0" aria-hidden="true" />
                      ) : file.status === "processing" ? (
                        <Loader2 className="h-5 w-5 text-primary shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <FileText className="h-5 w-5 text-muted-foreground shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                        {file.status === "processing" && <Progress value={file.progress} className="mt-1 h-1" />}
                        {file.status === "error" && <p className="text-xs text-destructive truncate">{file.error}</p>}
                      </div>
                    </div>
                    <Badge
                      variant={
                        file.status === "completed" ? "default" : file.status === "error" ? "destructive" : "secondary"
                      }
                      className="shrink-0 ml-2"
                    >
                      {file.status === "completed"
                        ? "Done"
                        : file.status === "error"
                          ? "Failed"
                          : file.status === "processing"
                            ? `${Math.round(file.progress)}%`
                            : "Pending"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div
              className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-lg bg-secondary/50 p-4">
            <h4 className="mb-2 text-sm font-medium text-foreground">Supported for multi-file processing:</h4>
            <ul className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                Textbooks & Manuals
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                Research Papers
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                Scripts & Screenplays
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                Documentation
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
