"use client"

import { FileSearch, Layers, Wand2, Download, BookOpen, MessageSquare, ListChecks, Lightbulb } from "lucide-react"

const features = [
  {
    icon: FileSearch,
    title: "Smart Extraction",
    description: "Advanced PDF parsing with OCR support for scanned documents and complex layouts.",
  },
  {
    icon: Layers,
    title: "Block Detection",
    description: "Automatically identifies chapters, theorems, definitions, problems, and solutions.",
  },
  {
    icon: BookOpen,
    title: "Semantic Chunking",
    description: "Intelligent text splitting that preserves context and meaning across chunks.",
  },
  {
    icon: MessageSquare,
    title: "Q&A Generation",
    description: "Create question-answer pairs perfect for conversational AI fine-tuning.",
  },
  {
    icon: ListChecks,
    title: "MCQ Builder",
    description: "Generate multiple choice questions with distractors for evaluation datasets.",
  },
  {
    icon: Lightbulb,
    title: "Concept Extraction",
    description: "Extract key concepts and their explanations for knowledge base training.",
  },
  {
    icon: Wand2,
    title: "LLM Enhancement",
    description: "Optional AI-powered content enhancement for higher quality outputs.",
  },
  {
    icon: Download,
    title: "Multiple Formats",
    description: "Export to JSONL, CSV, Parquet, or Hugging Face dataset format.",
  },
]

export function Features() {
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-16 max-w-2xl text-center">
          <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Everything you need to create training data
          </h2>
          <p className="text-lg text-muted-foreground">
            Powerful features designed for ML engineers, researchers, and AI enthusiasts.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <div
              key={index}
              className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/50 hover:bg-card/80"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 font-semibold text-foreground">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
