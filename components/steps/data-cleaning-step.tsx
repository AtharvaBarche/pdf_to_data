"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { ArrowRight, AlertCircle, CheckCircle2, XCircle } from "lucide-react"
import { cleanQuantitativeDataset, type QuantitativeQuestion, type CleaningReport } from "@/lib/data-cleaner"

interface DataCleaningStepProps {
  onComplete: (questions: QuantitativeQuestion[], report: CleaningReport) => void
  onBack: () => void
}

export function DataCleaningStep({ onComplete, onBack }: DataCleaningStepProps) {
  const [rawText, setRawText] = useState("")
  const [report, setReport] = useState<CleaningReport | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleProcess = useCallback(async () => {
    if (!rawText.trim()) {
      setError("Please paste or enter text to clean")
      return
    }

    setIsProcessing(true)
    setError(null)

    try {
      // Simulate processing with setTimeout for realistic UI
      await new Promise((resolve) => setTimeout(resolve, 500))
      const cleaningReport = cleanQuantitativeDataset(rawText)
      setReport(cleaningReport)

      if (cleaningReport.validQuestions === 0) {
        setError("No valid questions were extracted. Please check your input.")
      }
    } catch (err) {
      setError(`Processing error: ${err instanceof Error ? err.message : "Unknown error"}`)
    } finally {
      setIsProcessing(false)
    }
  }, [rawText])

  const handleContinue = useCallback(() => {
    if (report && report.questions.length > 0) {
      onComplete(report.questions, report)
    }
  }, [report, onComplete])

  if (report) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Cleaning Summary */}
        <Card
          className={
            report.validQuestions > 0 ? "border-accent/50 bg-accent/5" : "border-destructive/50 bg-destructive/5"
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {report.validQuestions > 0 ? (
                <CheckCircle2 className="h-5 w-5 text-accent" />
              ) : (
                <AlertCircle className="h-5 w-5 text-destructive" />
              )}
              Data Cleaning Complete
            </CardTitle>
            <CardDescription>Processed {report.totalProcessed} raw question segments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Processed</p>
                <p className="text-2xl font-bold">{report.totalProcessed}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Valid</p>
                <p className="text-2xl font-bold text-accent">{report.validQuestions}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Invalid</p>
                <p className="text-2xl font-bold text-destructive">{report.invalidQuestions}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Success Rate</p>
                <p className="text-2xl font-bold">
                  {report.totalProcessed > 0 ? Math.round((report.validQuestions / report.totalProcessed) * 100) : 0}%
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Extraction Progress</p>
              <Progress
                value={report.totalProcessed > 0 ? (report.validQuestions / report.totalProcessed) * 100 : 0}
                className="h-2"
              />
            </div>

            {/* Rejection Reasons */}
            {Object.keys(report.rejectedReasons).length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium">Rejection Reasons</p>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(report.rejectedReasons).map(([reason, count]) => (
                    <div key={reason} className="text-xs bg-secondary p-2 rounded flex items-center justify-between">
                      <span className="capitalize">{reason.replace(/_/g, " ")}</span>
                      <Badge variant="outline">{count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warnings */}
            {report.warnings.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium">Warnings</p>
                {report.warnings.map((warning, idx) => (
                  <Alert key={idx} className="border-yellow-500/50 bg-yellow-500/10">
                    <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                    <AlertDescription className="text-xs text-yellow-700 dark:text-yellow-300">
                      {warning}
                    </AlertDescription>
                  </Alert>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sample Valid Questions */}
        {report.validQuestions > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sample Cleaned Questions</CardTitle>
              <CardDescription>First 3 valid questions extracted from your text</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-4 pr-4">
                  {report.questions.slice(0, 3).map((q, idx) => (
                    <div key={q.id} className="border border-border rounded-lg p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="font-medium text-sm text-foreground">{q.question}</p>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {q.id}
                        </Badge>
                      </div>

                      {q.options.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-muted-foreground">Options</p>
                          <ul className="text-xs space-y-1">
                            {q.options.map((opt, i) => (
                              <li key={i} className="text-foreground">
                                ({String.fromCharCode(97 + i)}) {opt}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {q.answer && (
                        <div className="text-xs">
                          <span className="font-medium text-muted-foreground">Answer: </span>
                          <span className="text-accent font-medium">{q.answer}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
          <Button onClick={handleContinue} disabled={report.validQuestions === 0} className="gap-2">
            Continue with {report.validQuestions} Questions
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Paste Raw PDF Text</CardTitle>
          <CardDescription>
            Paste the raw text extracted from your PDF. The cleaner operates in STRICT NO-MERCY MODE:
            <ul className="mt-2 space-y-1 list-disc list-inside text-xs text-muted-foreground">
              <li>🚫 Never repairs broken text</li>
              <li>🚫 Never guesses missing information</li>
              <li>🚫 Never merges unrelated content</li>
              <li>✅ Removes headers, footers, OCR garbage</li>
              <li>✅ Detects and segments individual questions only</li>
              <li>✅ Extracts questions, options, and answers only if explicit</li>
              <li>✅ Validates alignment and semantic relevance</li>
              <li>✅ Zero-tolerance for hallucinated content</li>
            </ul>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Textarea
              placeholder="Paste your raw quantitative aptitude questions text here..."
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="min-h-64 font-mono text-sm"
              disabled={isProcessing}
            />

            {error && (
              <Alert className="border-destructive/50 bg-destructive/10">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <AlertDescription className="text-destructive text-sm">{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{rawText.length} characters</span>
              <div className="flex-1" />
              <Button onClick={handleProcess} disabled={isProcessing || rawText.length === 0} className="gap-2">
                {isProcessing ? "Processing..." : "Clean & Extract"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="bg-secondary/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-accent" />
              Strict Validation
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Questions are validated for length, format, semantic relevance, and no hallucinated content.
          </CardContent>
        </Card>

        <Card className="bg-secondary/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <XCircle className="h-4 w-4 text-destructive" />
              Duplicate Removal
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Exact and near-duplicate questions are automatically detected and removed.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
