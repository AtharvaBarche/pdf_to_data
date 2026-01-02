"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, CheckCircle2, AlertTriangle } from "lucide-react"
import type { DatasetValidatorReport } from "@/lib/dataset-validator"

interface ValidationReportProps {
  report: DatasetValidatorReport
}

export function DatasetValidatorReportComponent({ report }: ValidationReportProps) {
  const errorCount = report.errors.filter((e) => e.severity === "critical").length
  const warningCount = report.errors.filter((e) => e.severity === "warning").length

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Validation Report</CardTitle>
          <CardDescription>{report.summary}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-card p-4 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Valid Items</p>
              <p className="text-2xl font-bold text-green-500">{report.validItems}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 text-center space-y-2">
              <AlertTriangle className="h-8 w-8 text-yellow-500 mx-auto" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Warnings</p>
              <p className="text-2xl font-bold text-yellow-500">{warningCount}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 text-center space-y-2">
              <AlertCircle className="h-8 w-8 text-destructive mx-auto" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Critical Errors</p>
              <p className="text-2xl font-bold text-destructive">{errorCount}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {report.errors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Issues Found</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {report.errors.slice(0, 10).map((error, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-xs ${
                    error.severity === "critical"
                      ? "border-destructive/50 bg-destructive/5"
                      : "border-yellow-500/50 bg-yellow-500/5"
                  }`}
                >
                  <p className="font-medium">Item {error.itemIndex + 1}</p>
                  {error.errors.map((err, i) => (
                    <p key={i} className="text-muted-foreground">
                      • {err}
                    </p>
                  ))}
                </div>
              ))}
              {report.errors.length > 10 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  +{report.errors.length - 10} more issues...
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
