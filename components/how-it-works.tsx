"use client"

import { Upload, Settings, Eye, Download } from "lucide-react"

const steps = [
  {
    step: 1,
    icon: Upload,
    title: "Upload Your PDF",
    description:
      "Drag and drop your PDF file (up to 100MB) or browse to select. Supports textbooks, research papers, and documentation.",
  },
  {
    step: 2,
    icon: Settings,
    title: "Configure Settings",
    description:
      "Choose your dataset type, chunk size, and export format. Enable LLM enhancement for premium quality outputs.",
  },
  {
    step: 3,
    icon: Eye,
    title: "Preview & Refine",
    description:
      "Review extracted content and generated datasets. Make adjustments to filtering and structure as needed.",
  },
  {
    step: 4,
    icon: Download,
    title: "Export Dataset",
    description: "Download your dataset in JSONL, CSV, Parquet, or Hugging Face format ready for training.",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-border bg-secondary/30 py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-16 max-w-2xl text-center">
          <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground md:text-4xl">How it works</h2>
          <p className="text-lg text-muted-foreground">
            Four simple steps to transform your documents into AI-ready datasets.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((item) => (
            <div key={item.step} className="relative">
              <div className="mb-4 flex items-center gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {item.step}
                </div>
                {item.step < 4 && <div className="hidden h-px flex-1 bg-border lg:block" />}
              </div>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-card text-primary">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 font-semibold text-foreground">{item.title}</h3>
              <p className="text-sm text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
