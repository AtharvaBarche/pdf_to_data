"use client"

import { Button } from "@/components/ui/button"
import { ArrowRight, FileText, Database, Cpu } from "lucide-react"
import Link from "next/link"

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-20">
      {/* Background gradient */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 py-1.5 text-sm text-muted-foreground">
            <span className="flex h-2 w-2 rounded-full bg-accent" />
            Now supporting 100MB PDF files
          </div>

          <h1 className="mb-6 text-balance text-5xl font-bold tracking-tight text-foreground md:text-6xl lg:text-7xl">
            Transform PDFs into
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              {" "}
              AI Training Data
            </span>
          </h1>

          <p className="mb-10 text-pretty text-lg text-muted-foreground md:text-xl">
            Convert your PDF books, papers, and documents into structured datasets perfect for fine-tuning and training
            AI models. No coding required.
          </p>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" className="gap-2" asChild>
              <Link href="/app">
                Start Converting
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#how-it-works">See How It Works</Link>
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-20 grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card/50 p-6">
            <FileText className="h-8 w-8 text-primary" />
            <span className="text-3xl font-bold text-foreground">100MB</span>
            <span className="text-sm text-muted-foreground">Max File Size</span>
          </div>
          <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card/50 p-6">
            <Database className="h-8 w-8 text-accent" />
            <span className="text-3xl font-bold text-foreground">8+</span>
            <span className="text-sm text-muted-foreground">Dataset Types</span>
          </div>
          <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card/50 p-6">
            <Cpu className="h-8 w-8 text-primary" />
            <span className="text-3xl font-bold text-foreground">4</span>
            <span className="text-sm text-muted-foreground">Export Formats</span>
          </div>
        </div>
      </div>
    </section>
  )
}
