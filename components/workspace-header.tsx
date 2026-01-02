"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Sparkles, RotateCcw } from "lucide-react"

interface WorkspaceHeaderProps {
  onReset: () => void
}

export function WorkspaceHeader({ onReset }: WorkspaceHeaderProps) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold text-foreground">Data Alchemy</span>
        </Link>

        <Button variant="ghost" size="sm" onClick={onReset} className="gap-2">
          <RotateCcw className="h-4 w-4" />
          Start Over
        </Button>
      </div>
    </header>
  )
}
