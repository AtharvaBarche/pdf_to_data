// PDF.js loaded from CDN
declare global {
  interface Window {
    pdfjsLib: typeof import("pdfjs-dist")
  }
}

import type { TextChunk, ContentBlock } from "./types"

export type { TextChunk, ContentBlock }

export interface ExtractedPage {
  pageNumber: number
  text: string
  lines: string[]
}

export interface PDFExtractionResult {
  fileName: string
  fileSize: number
  pageCount: number
  totalText: string
  pages: ExtractedPage[]
  chunks: TextChunk[]
  blocks: ContentBlock[]
}

let pdfJsLoaded = false
let pdfJsLoadPromise: Promise<void> | null = null
const SCRIPT_LOAD_TIMEOUT = 30000 // 30 seconds

async function loadPdfJs(): Promise<void> {
  if (pdfJsLoaded && window.pdfjsLib) return

  if (pdfJsLoadPromise) return pdfJsLoadPromise

  pdfJsLoadPromise = new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      pdfJsLoaded = true
      resolve()
      return
    }

    const script = document.createElement("script")
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"

    const timeoutId = setTimeout(() => {
      reject(new Error("PDF.js library took too long to load. Please check your internet connection and try again."))
    }, SCRIPT_LOAD_TIMEOUT)

    script.onload = () => {
      clearTimeout(timeoutId)
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"
        pdfJsLoaded = true
        resolve()
      } else {
        reject(new Error("PDF.js library failed to initialize properly"))
      }
    }
    script.onerror = () => {
      clearTimeout(timeoutId)
      reject(new Error("Failed to load PDF.js from CDN. Please check your internet connection and try again."))
    }
    document.head.appendChild(script)
  })

  return pdfJsLoadPromise
}

function estimateTokens(text: string): number {
  if (!text || typeof text !== "string") return 0
  return Math.ceil(text.length / 4)
}

function detectBlockType(text: string): ContentBlock["type"] | null {
  if (!text || typeof text !== "string") return null
  const firstLine = text.split("\n")[0]?.toLowerCase() || ""
  const fullText = text.toLowerCase()

  // Script/dialogue detection
  if (/^(int\.|ext\.|interior|exterior)\s/i.test(firstLine)) return "scene"
  if (/^[A-Z][A-Z\s]+:/.test(text.split("\n")[0] || "")) return "dialogue"

  if (/^(chapter|part)\s+\d+/i.test(firstLine)) return "chapter"
  if (/^(section|\d+\.\d+|\d+\.)/i.test(firstLine)) return "section"
  if (/^definition[:\s]/i.test(firstLine) || /\bdefinition\s*\d*[:.]/i.test(firstLine)) return "definition"
  if (/^theorem[:\s]/i.test(firstLine) || /\btheorem\s*\d*[:.]/i.test(firstLine)) return "theorem"
  if (/^example[:\s]/i.test(firstLine) || /\bexample\s*\d*[:.]/i.test(firstLine)) return "example"
  if (/^exercise[:\s]/i.test(firstLine) || /\bexercise\s*\d*[:.]/i.test(firstLine)) return "exercise"
  if (/^(note|remark)[:\s]/i.test(firstLine)) return "note"
  if (/^summary[:\s]/i.test(firstLine)) return "summary"

  return null
}

function extractBlockTitle(text: string): string {
  if (!text || typeof text !== "string") return "Untitled"
  const firstLine = text.split("\n")[0]?.trim() || "Untitled"
  if (firstLine.length < 100) return firstLine
  return firstLine.slice(0, 100) + "..."
}

function chunkText(pages: ExtractedPage[], chunkSize = 500, sourceFileName?: string): TextChunk[] {
  if (!pages || !Array.isArray(pages) || pages.length === 0) return []

  const chunks: TextChunk[] = []
  let currentChunk = ""
  let currentPage = 1
  let startLine = 0
  let chunkId = 0

  for (const page of pages) {
    if (!page || !Array.isArray(page.lines)) continue

    for (let lineIdx = 0; lineIdx < page.lines.length; lineIdx++) {
      const line = page.lines[lineIdx]
      if (typeof line !== "string") continue

      if (!currentChunk) {
        currentPage = page.pageNumber
        startLine = lineIdx
      }

      currentChunk += line + "\n"
      const tokenCount = estimateTokens(currentChunk)

      if (tokenCount >= chunkSize) {
        // Detect chunk type including dialogue
        let chunkType: TextChunk["type"] = "paragraph"
        if (/^\s*[-•*]\s/.test(currentChunk)) chunkType = "list"
        else if (/```|^\s{4,}/.test(currentChunk)) chunkType = "code"
        else if (/^[A-Z][A-Z\s]+:/.test(currentChunk)) chunkType = "dialogue"

        chunks.push({
          id: `chunk-${chunkId++}`,
          text: currentChunk.trim(),
          type: chunkType,
          page: currentPage,
          startLine,
          endLine: lineIdx,
          tokenCount: estimateTokens(currentChunk.trim()),
          sourceFile: sourceFileName,
        })

        currentChunk = ""
      }
    }
  }

  if (currentChunk.trim()) {
    chunks.push({
      id: `chunk-${chunkId}`,
      text: currentChunk.trim(),
      type: "paragraph",
      page: currentPage,
      startLine,
      endLine: 0,
      tokenCount: estimateTokens(currentChunk.trim()),
      sourceFile: sourceFileName,
    })
  }

  return chunks
}

function extractBlocks(pages: ExtractedPage[], sourceFileName?: string): ContentBlock[] {
  if (!pages || !Array.isArray(pages) || pages.length === 0) return []

  const blocks: ContentBlock[] = []
  let currentBlock: { type: ContentBlock["type"]; content: string; page: number } | null = null
  let blockId = 0

  for (const page of pages) {
    if (!page || !Array.isArray(page.lines)) continue

    for (const line of page.lines) {
      if (typeof line !== "string") continue

      const blockType = detectBlockType(line)

      if (blockType) {
        if (currentBlock && currentBlock.content.trim()) {
          blocks.push({
            id: `block-${blockId++}`,
            type: currentBlock.type,
            title: extractBlockTitle(currentBlock.content),
            content: currentBlock.content.trim(),
            page: currentBlock.page,
            sourceFile: sourceFileName,
          })
        }

        currentBlock = {
          type: blockType,
          content: line + "\n",
          page: page.pageNumber,
        }
      } else if (currentBlock) {
        currentBlock.content += line + "\n"
      }
    }
  }

  if (currentBlock && currentBlock.content.trim()) {
    blocks.push({
      id: `block-${blockId}`,
      type: currentBlock.type,
      title: extractBlockTitle(currentBlock.content),
      content: currentBlock.content.trim(),
      page: currentBlock.page,
      sourceFile: sourceFileName,
    })
  }

  if (blocks.length === 0) {
    const fullText = pages.map((p) => p?.text || "").join("\n\n")
    const paragraphs = fullText.split(/\n\s*\n/).filter((p) => p && p.trim().length > 100)

    paragraphs.slice(0, 50).forEach((para, idx) => {
      blocks.push({
        id: `block-${idx}`,
        type: "section",
        title: extractBlockTitle(para),
        content: para.trim(),
        page: 1,
        sourceFile: sourceFileName,
      })
    })
  }

  return blocks
}

async function readFileAsArrayBuffer(file: File, onProgress?: (progress: number) => void): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("No file provided"))
      return
    }

    const reader = new FileReader()

    reader.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = (event.loaded / event.total) * 100
        onProgress(progress)
      }
    }

    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result)
      } else {
        reject(new Error("Failed to read file as ArrayBuffer. The file may be corrupted."))
      }
    }

    reader.onerror = () => {
      const errorMsg = reader.error?.message || "Unknown error"
      reject(new Error(`Failed to read file: ${errorMsg}. Please try again.`))
    }

    reader.onabort = () => {
      reject(new Error("File reading was cancelled"))
    }

    try {
      reader.readAsArrayBuffer(file)
    } catch (error) {
      reject(new Error(`Failed to start reading file: ${error instanceof Error ? error.message : "Unknown error"}`))
    }
  })
}

export async function extractPDFContent(
  file: File,
  onProgress?: (progress: number, status: string) => void,
): Promise<PDFExtractionResult> {
  if (!file) {
    throw new Error("No file provided. Please select a PDF file.")
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("Invalid file type. Please upload a PDF file.")
  }

  const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100MB
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      `File size exceeds 100MB limit. Your file is ${(file.size / (1024 * 1024)).toFixed(1)}MB. Please use a smaller file.`,
    )
  }

  if (file.size === 0) {
    throw new Error("The PDF file is empty. Please select a valid PDF file.")
  }

  onProgress?.(1, "Loading PDF.js library...")

  try {
    await loadPdfJs()
  } catch (error) {
    throw new Error(
      `Failed to load PDF processing library: ${error instanceof Error ? error.message : "Unknown error"}`,
    )
  }

  const pdfjsLib = window.pdfjsLib

  if (!pdfjsLib) {
    throw new Error("PDF.js library is not available. Please refresh the page and try again.")
  }

  onProgress?.(3, "Reading PDF file...")

  let arrayBuffer: ArrayBuffer
  try {
    arrayBuffer = await readFileAsArrayBuffer(file, (readProgress) => {
      const mappedProgress = 3 + (readProgress / 100) * 5
      onProgress?.(mappedProgress, `Reading file... ${readProgress.toFixed(0)}%`)
    })
  } catch (error) {
    throw new Error(`Failed to read PDF file: ${error instanceof Error ? error.message : "Unknown error"}`)
  }

  onProgress?.(8, "Loading PDF document...")

  let pdf
  try {
    pdf = await pdfjsLib.getDocument({
      data: arrayBuffer,
      disableFontFace: true,
      disableRange: false,
      disableStream: false,
    }).promise
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error"
    if (errorMsg.includes("password")) {
      throw new Error("This PDF is password protected. Please remove the password protection and try again.")
    }
    if (errorMsg.includes("Invalid") || errorMsg.includes("corrupt")) {
      throw new Error("This PDF file appears to be corrupted or invalid. Please try a different file.")
    }
    throw new Error(`Failed to parse PDF: ${errorMsg}`)
  }

  const pages: ExtractedPage[] = []
  const totalPages = pdf.numPages

  if (totalPages === 0) {
    throw new Error("This PDF has no pages. Please select a valid PDF file.")
  }

  onProgress?.(10, `Extracting text from ${totalPages} pages...`)

  const BATCH_SIZE = 10
  let extractedTextCount = 0

  for (let batch = 0; batch < Math.ceil(totalPages / BATCH_SIZE); batch++) {
    const startPage = batch * BATCH_SIZE + 1
    const endPage = Math.min((batch + 1) * BATCH_SIZE, totalPages)

    for (let i = startPage; i <= endPage; i++) {
      try {
        const page = await pdf.getPage(i)
        const textContent = await page.getTextContent()

        const items = textContent.items as { str: string; transform: number[] }[]
        const lineMap = new Map<number, string[]>()

        for (const item of items) {
          if (!item?.str?.trim()) continue
          const y = Math.round(item.transform?.[5] || 0)
          if (!lineMap.has(y)) {
            lineMap.set(y, [])
          }
          lineMap.get(y)!.push(item.str)
        }

        const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a)
        const lines = sortedYs.map((y) => lineMap.get(y)!.join(" ").trim()).filter((l) => l)
        const text = lines.join("\n")

        if (text.trim()) {
          extractedTextCount++
        }

        pages.push({
          pageNumber: i,
          text,
          lines,
        })

        const progress = 10 + (i / totalPages) * 60
        onProgress?.(progress, `Extracted page ${i} of ${totalPages}`)
      } catch (pageError) {
        console.warn(`Failed to extract page ${i}:`, pageError)
        pages.push({
          pageNumber: i,
          text: "",
          lines: [],
        })
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  if (extractedTextCount === 0) {
    throw new Error(
      "Could not extract any text from this PDF. It may be image-based (scanned) or have no selectable text. Please try a different PDF with actual text content.",
    )
  }

  onProgress?.(75, "Analyzing document structure...")

  const totalText = pages.map((p) => p.text).join("\n\n")

  if (totalText.trim().length < 50) {
    throw new Error(
      "The extracted text is too short to generate meaningful training data. Please use a PDF with more content.",
    )
  }

  onProgress?.(85, "Creating semantic chunks...")
  const chunks = chunkText(pages, 500, file.name)

  onProgress?.(95, "Extracting content blocks...")
  const blocks = extractBlocks(pages, file.name)

  onProgress?.(100, "Complete!")

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: totalPages,
    totalText,
    pages,
    chunks,
    blocks,
  }
}

export function mergeExtractions(extractions: PDFExtractionResult[]): {
  chunks: TextChunk[]
  blocks: ContentBlock[]
  totalPages: number
  totalText: string
  fileNames: string[]
} {
  if (!extractions || extractions.length === 0) {
    return { chunks: [], blocks: [], totalPages: 0, totalText: "", fileNames: [] }
  }

  const allChunks: TextChunk[] = []
  const allBlocks: ContentBlock[] = []
  let totalPages = 0
  let totalText = ""
  const fileNames: string[] = []

  let chunkIdCounter = 0
  let blockIdCounter = 0

  for (const extraction of extractions) {
    if (!extraction) continue

    fileNames.push(extraction.fileName)
    totalPages += extraction.pageCount
    totalText += extraction.totalText + "\n\n"

    for (const chunk of extraction.chunks || []) {
      allChunks.push({
        ...chunk,
        id: `chunk-${chunkIdCounter++}`,
        sourceFile: extraction.fileName,
      })
    }

    for (const block of extraction.blocks || []) {
      allBlocks.push({
        ...block,
        id: `block-${blockIdCounter++}`,
        sourceFile: extraction.fileName,
      })
    }
  }

  return { chunks: allChunks, blocks: allBlocks, totalPages, totalText, fileNames }
}
