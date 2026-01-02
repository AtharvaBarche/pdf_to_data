"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { AlertCircle, AlertTriangle } from "lucide-react"
import type { QualityMetrics, QualityRecommendation } from "@/lib/dataset-quality"

interface QualityDashboardProps {
  metrics: QualityMetrics
  recommendations: QualityRecommendation[]
}

export function QualityDashboard({ metrics, recommendations }: QualityDashboardProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-500"
    if (score >= 60) return "text-yellow-500"
    return "text-red-500"
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Dataset Quality Score</CardTitle>
              <CardDescription>Comprehensive quality metrics for your training data</CardDescription>
            </div>
            <div className={`text-3xl font-bold ${getScoreColor(metrics.overallQualityScore)}`}>
              {metrics.overallQualityScore}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Avg Token Length</p>
              <p className="text-2xl font-semibold">{metrics.averageTokenLength}</p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Readability</p>
              <div className="space-y-1">
                <p className="text-2xl font-semibold">{metrics.readabilityScore}%</p>
                <Progress value={metrics.readabilityScore} className="h-1" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Diversity</p>
              <div className="space-y-1">
                <p className="text-2xl font-semibold">{metrics.instructionDiversity}%</p>
                <Progress value={metrics.instructionDiversity} className="h-1" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Redundancy</p>
              <div className="space-y-1">
                <p className="text-2xl font-semibold text-destructive">{metrics.redundancyPercentage}%</p>
                <Progress value={100 - metrics.redundancyPercentage} className="h-1" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Noise Level</p>
              <div className="space-y-1">
                <p className="text-2xl font-semibold">{metrics.noiseLevel}%</p>
                <Progress value={100 - metrics.noiseLevel} className="h-1" />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Completeness</p>
              <div className="space-y-1">
                <p className="text-2xl font-semibold text-accent">{metrics.completenessScore}%</p>
                <Progress value={metrics.completenessScore} className="h-1" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Improvement Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 ${
                    rec.severity === "high"
                      ? "border-destructive/50 bg-destructive/5"
                      : rec.severity === "medium"
                        ? "border-yellow-500/50 bg-yellow-500/5"
                        : "border-blue-500/50 bg-blue-500/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        rec.severity === "high"
                          ? "text-destructive"
                          : rec.severity === "medium"
                            ? "text-yellow-600 dark:text-yellow-400"
                            : "text-blue-600 dark:text-blue-400"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex-1 space-y-1">
                      <p className="font-medium text-sm">{rec.issue}</p>
                      <p className="text-xs text-muted-foreground">{rec.suggestion}</p>
                      <Badge variant="secondary" className="text-xs">
                        {rec.itemsAffected} items affected
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
