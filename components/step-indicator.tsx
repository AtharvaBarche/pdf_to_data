"use client"

import { Check, Upload, Target, Settings, Eye, Download } from "lucide-react"
import { cn } from "@/lib/utils"

const steps = [
  { number: 1, title: "Upload", icon: Upload },
  { number: 2, title: "Purpose", icon: Target },
  { number: 3, title: "Configure", icon: Settings },
  { number: 4, title: "Preview", icon: Eye },
  { number: 5, title: "Export", icon: Download },
]

interface StepIndicatorProps {
  currentStep: number
}

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center">
      <div className="flex items-center gap-2">
        {steps.map((step, index) => (
          <div key={step.number} className="flex items-center">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all",
                  currentStep > step.number
                    ? "border-primary bg-primary text-primary-foreground"
                    : currentStep === step.number
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground",
                )}
                aria-current={currentStep === step.number ? "step" : undefined}
              >
                {currentStep > step.number ? (
                  <Check className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <span
                className={cn(
                  "hidden text-sm font-medium sm:block",
                  currentStep >= step.number ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.title}
              </span>
            </div>

            {index < steps.length - 1 && (
              <div
                className={cn(
                  "mx-4 h-px w-8 transition-colors lg:w-16",
                  currentStep > step.number ? "bg-primary" : "bg-border",
                )}
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
