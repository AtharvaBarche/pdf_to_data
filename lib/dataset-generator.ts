import type {
  TextChunk,
  ContentBlock,
  DatasetItem,
  GeneratedDataset,
  GenerationConfig,
  JsonFormatType,
  ExportFormat,
} from "./types"

export type { DatasetItem, GeneratedDataset, GenerationConfig, JsonFormatType }

function cleanText(text: string | null | undefined): string {
  if (!text || typeof text !== "string") return ""
  return text.replace(/\s+/g, " ").replace(/\n+/g, " ").trim()
}

function safetyCleanForExport(text: string | null | undefined): string {
  if (!text || typeof text !== "string") return ""

  return text
    .replace(/\0/g, "") // Remove null characters
    .replace(/\s+/g, " ") // Normalize whitespace
    .replace(/\n+/g, " ") // Collapse newlines
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "") // Remove control characters
    .trim()
}

function validateTrainingItem(item: DatasetItem): boolean {
  // Check for empty or missing essential fields
  const instruction = item.question || item.instruction || item.prompt || item.input
  const response = item.answer || item.output || item.completion || item.response

  if (!instruction || !response) return false
  if (typeof instruction !== "string" || typeof response !== "string") return false
  if (instruction.length < 10 || response.length < 20) return false

  // Check for low-value patterns
  const lowValuePatterns = [/^[\s.!?]*$/, /^undefined$/i, /^null$/i, /^na$/i, /^n\/a$/i]

  for (const pattern of lowValuePatterns) {
    if (pattern.test(instruction) || pattern.test(response)) {
      return false
    }
  }

  return true
}

function generateQuestion(text: string | null | undefined, chunkIndex: number): string {
  if (!text || typeof text !== "string") return ""

  const sentences = text.split(/[.!?]+/).filter((s) => s && s.trim().length > 20)
  if (sentences.length === 0) return ""

  const firstSentence = cleanText(sentences[0])
  if (!firstSentence) return ""

  const words = firstSentence.split(" ").filter((w) => w && w.length > 3)
  const keyPhrase = words.slice(0, 8).join(" ")

  if (!keyPhrase) return "What is the main topic discussed here?"

  const questionTypes = [
    `What is ${keyPhrase.toLowerCase()}?`,
    `How does ${keyPhrase.toLowerCase()} work?`,
    `Explain ${keyPhrase.toLowerCase()}.`,
    `What can you tell me about ${keyPhrase.toLowerCase()}?`,
    `Describe ${keyPhrase.toLowerCase()}.`,
  ]

  return questionTypes[chunkIndex % questionTypes.length]
}

function generateQAPairs(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  if (Array.isArray(chunks)) {
    chunks.forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 50) return

      const question = generateQuestion(chunk.text, idx)
      if (!question) return

      const item: DatasetItem = {
        id: `qa-${idx}`,
        question: question,
        answer: cleanText(chunk.text),
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  if (Array.isArray(blocks)) {
    blocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 50) return

      const item: DatasetItem = {
        id: `qa-block-${idx}`,
        question: `What is the key information about ${(block.title || "this topic").toLowerCase()}?`,
        answer: cleanText(block.content),
        source_page: block.page || 1,
        chunk_id: block.id || `block-${idx}`,
        token_count: Math.ceil((block.content?.length || 0) / 4),
        block_type: block.type || "section",
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function generateScriptDialogue(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  // Look for dialogue blocks first
  const dialogueBlocks = blocks.filter((b) => b.type === "dialogue" || b.type === "scene")

  if (dialogueBlocks.length > 0) {
    dialogueBlocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 30) return

      const item: DatasetItem = {
        id: `script-${idx}`,
        scene_heading: block.type === "scene" ? block.title : "",
        dialogue: cleanText(block.content),
        character: extractCharacterName(block.content),
        source_page: block.page || 1,
        block_id: block.id || `block-${idx}`,
        token_count: Math.ceil((block.content?.length || 0) / 4),
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  // Also generate from dialogue-type chunks
  const dialogueChunks = chunks.filter((c) => c.type === "dialogue")
  dialogueChunks.forEach((chunk, idx) => {
    if (!chunk?.text || chunk.text.length < 30) return

    const item: DatasetItem = {
      id: `script-chunk-${idx}`,
      prompt: "Continue the dialogue:",
      dialogue: cleanText(chunk.text),
      character: extractCharacterName(chunk.text),
      source_page: chunk.page || 1,
      chunk_id: chunk.id || `chunk-${idx}`,
      token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
    }

    if (includeMetadata && chunk.sourceFile) {
      item.source_file = chunk.sourceFile
    }

    items.push(item)
  })

  // If no dialogue found, create from regular text with dialogue prompts
  if (items.length === 0) {
    chunks.slice(0, 50).forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 100) return

      const item: DatasetItem = {
        id: `script-${idx}`,
        prompt: "Write a dialogue scene about the following topic:",
        context: cleanText(chunk.text.slice(0, 300)),
        expected_output: "A dialogue scene with characters discussing the topic",
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function extractCharacterName(text: string): string {
  const match = text.match(/^([A-Z][A-Z\s]+):/m)
  return match ? match[1].trim() : ""
}

function generateEvaluationSet(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  const sources = blocks.length > 0 ? blocks : chunks

  sources.forEach((source, idx) => {
    const content = "content" in source ? source.content : source.text
    if (!content || content.length < 100) return

    const sentences = content.split(/[.!?]+/).filter((s) => s && s.trim().length > 30)
    if (sentences.length < 2) return

    // Create evaluation item with ground truth
    const item: DatasetItem = {
      id: `eval-${idx}`,
      input: cleanText(sentences[0]),
      expected_output: cleanText(sentences.slice(1, 3).join(". ") + "."),
      ground_truth: cleanText(content),
      difficulty: content.length > 500 ? "hard" : content.length > 200 ? "medium" : "easy",
      category: "type" in source ? source.type : "general",
      source_page: source.page || 1,
      chunk_id: source.id || `chunk-${idx}`,
      token_count: Math.ceil((content?.length || 0) / 4),
    }

    if (includeMetadata) {
      item.source_file = source.sourceFile
      item.evaluation_criteria = ["accuracy", "completeness", "relevance"]
    }

    items.push(item)
  })

  return items
}

function generateInstructionResponse(
  chunks: TextChunk[],
  blocks: ContentBlock[],
  includeMetadata: boolean,
): DatasetItem[] {
  const items: DatasetItem[] = []

  const instructionTemplates = [
    "Summarize the following text:",
    "Explain the key concepts in this passage:",
    "What are the main points discussed here?",
    "Provide a detailed explanation of:",
    "Analyze the following content:",
    "Extract the key information from:",
  ]

  if (Array.isArray(chunks)) {
    chunks.forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 100) return

      const instruction = instructionTemplates[idx % instructionTemplates.length]

      const item: DatasetItem = {
        id: `inst-${idx}`,
        instruction: instruction,
        input: cleanText(chunk.text.slice(0, 500)),
        output: cleanText(chunk.text),
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  if (Array.isArray(blocks)) {
    blocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 50) return

      let instruction = ""
      switch (block.type) {
        case "definition":
          instruction = "Define and explain the following term:"
          break
        case "theorem":
          instruction = "State and explain the following theorem:"
          break
        case "example":
          instruction = "Work through this example and explain the solution:"
          break
        case "exercise":
          instruction = "Solve this exercise and show your work:"
          break
        default:
          instruction = "Explain the following concept in detail:"
      }

      const item: DatasetItem = {
        id: `inst-block-${idx}`,
        instruction,
        input: block.title || "",
        output: cleanText(block.content),
        source_page: block.page || 1,
        chunk_id: block.id || `block-${idx}`,
        block_type: block.type || "section",
        token_count: Math.ceil((block.content?.length || 0) / 4),
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function generateMCQ(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  if (Array.isArray(blocks)) {
    blocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 100) return

      const sentences = block.content.split(/[.!?]+/).filter((s) => s && s.trim().length > 30)
      if (sentences.length < 2) return

      const correctAnswer = cleanText(sentences[0])
      const wrongAnswers = [
        "This is an incorrect option that does not match the source material.",
        "This option contains information not found in the original text.",
        "This answer misrepresents the key concepts from the passage.",
      ]

      const item: DatasetItem = {
        id: `mcq-${idx}`,
        question: `Based on the content about "${(block.title || "this topic").slice(0, 50)}", which statement is correct?`,
        options: {
          A: correctAnswer.slice(0, 200),
          B: wrongAnswers[0],
          C: wrongAnswers[1],
          D: wrongAnswers[2],
        },
        correct_answer: "A",
        explanation: `The correct answer is A because it directly comes from the source material.`,
        source_page: block.page || 1,
        chunk_id: block.id || `block-${idx}`,
        block_type: block.type || "section",
        token_count: Math.ceil((block.content?.length || 0) / 4),
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  if (items.length === 0 && Array.isArray(chunks)) {
    chunks.forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 200) return

      const sentences = chunk.text.split(/[.!?]+/).filter((s) => s && s.trim().length > 30)
      if (sentences.length < 2) return

      const correctAnswer = cleanText(sentences[0])

      const item: DatasetItem = {
        id: `mcq-${idx}`,
        question: `Which of the following statements is accurate based on the source text?`,
        options: {
          A: correctAnswer.slice(0, 200),
          B: "This statement is not supported by the source material.",
          C: "This option contradicts the information provided.",
          D: "This answer does not reflect the content accurately.",
        },
        correct_answer: "A",
        explanation: `Option A is correct as it directly reflects the source content.`,
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function generateCompletion(chunks: TextChunk[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  if (!Array.isArray(chunks)) return items

  chunks.forEach((chunk, idx) => {
    if (!chunk?.text || chunk.text.length < 200) return

    const midpoint = Math.floor(chunk.text.length / 2)
    const prompt = chunk.text.slice(0, midpoint)
    const completion = chunk.text.slice(midpoint)

    const item: DatasetItem = {
      id: `completion-${idx}`,
      prompt: cleanText(prompt),
      completion: cleanText(completion),
      source_page: chunk.page || 1,
      chunk_id: chunk.id || `chunk-${idx}`,
      token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
    }

    if (includeMetadata && chunk.sourceFile) {
      item.source_file = chunk.sourceFile
    }

    items.push(item)
  })

  return items
}

function generateSummarization(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  if (Array.isArray(blocks)) {
    blocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 200) return

      const sentences = block.content.split(/[.!?]+/).filter((s) => s && s.trim())
      const summary = cleanText(sentences.slice(0, 2).join(". ") + ".")

      const item: DatasetItem = {
        id: `summary-${idx}`,
        text: cleanText(block.content),
        summary: summary,
        title: block.title || "Untitled",
        source_page: block.page || 1,
        chunk_id: block.id || `block-${idx}`,
        block_type: block.type || "section",
        token_count: Math.ceil((block.content?.length || 0) / 4),
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  if (items.length === 0 && Array.isArray(chunks)) {
    chunks.forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 300) return

      const sentences = chunk.text.split(/[.!?]+/).filter((s) => s && s.trim())
      const summary = cleanText(sentences.slice(0, 2).join(". ") + ".")

      const item: DatasetItem = {
        id: `summary-${idx}`,
        text: cleanText(chunk.text),
        summary: summary,
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function generateConversation(chunks: TextChunk[], blocks: ContentBlock[], includeMetadata: boolean): DatasetItem[] {
  const items: DatasetItem[] = []

  if (Array.isArray(blocks)) {
    blocks.forEach((block, idx) => {
      if (!block?.content || block.content.length < 100) return

      const messages = [
        {
          role: "user",
          content: `Tell me about ${(block.title || "this topic").toLowerCase()}.`,
        },
        {
          role: "assistant",
          content: cleanText(block.content),
        },
      ]

      const sentences = block.content.split(/[.!?]+/).filter((s) => s && s.trim().length > 20)
      if (sentences.length > 3) {
        messages.push({
          role: "user",
          content: "Can you elaborate on that?",
        })
        messages.push({
          role: "assistant",
          content: cleanText(sentences.slice(2).join(". ") + "."),
        })
      }

      const item: DatasetItem = {
        id: `conv-${idx}`,
        messages,
        source_page: block.page || 1,
        chunk_id: block.id || `block-${idx}`,
        block_type: block.type || "section",
        token_count: Math.ceil((block.content?.length || 0) / 4),
      }

      if (includeMetadata && block.sourceFile) {
        item.source_file = block.sourceFile
      }

      items.push(item)
    })
  }

  if (items.length === 0 && Array.isArray(chunks)) {
    chunks.forEach((chunk, idx) => {
      if (!chunk?.text || chunk.text.length < 100) return

      const keyPhrase = chunk.text.split(" ").slice(0, 6).join(" ").toLowerCase()

      const messages = [
        {
          role: "user",
          content: `Explain ${keyPhrase || "this topic"}.`,
        },
        {
          role: "assistant",
          content: cleanText(chunk.text),
        },
      ]

      const item: DatasetItem = {
        id: `conv-${idx}`,
        messages,
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata && chunk.sourceFile) {
        item.source_file = chunk.sourceFile
      }

      items.push(item)
    })
  }

  return items
}

function generateRawChunks(chunks: TextChunk[], includeMetadata: boolean): DatasetItem[] {
  if (!Array.isArray(chunks)) return []

  return chunks
    .filter((chunk) => chunk?.text)
    .map((chunk, idx) => {
      const item: DatasetItem = {
        id: `chunk-${idx}`,
        text: cleanText(chunk.text),
        source_page: chunk.page || 1,
        chunk_id: chunk.id || `chunk-${idx}`,
        type: chunk.type || "paragraph",
        token_count: chunk.tokenCount || Math.ceil((chunk.text?.length || 0) / 4),
      }

      if (includeMetadata) {
        item.start_line = chunk.startLine || 0
        item.end_line = chunk.endLine || 0
        item.embedding_ready = true
        if (chunk.sourceFile) {
          item.source_file = chunk.sourceFile
        }
      }

      return item
    })
}

function splitTrainTest(items: DatasetItem[], ratio = 0.9): { train: DatasetItem[]; test: DatasetItem[] } {
  const shuffled = [...items].sort(() => Math.random() - 0.5)
  const splitIndex = Math.floor(shuffled.length * ratio)

  return {
    train: shuffled.slice(0, splitIndex),
    test: shuffled.slice(splitIndex),
  }
}

export function generateDataset(
  chunks: TextChunk[],
  blocks: ContentBlock[],
  config: GenerationConfig,
  fileNames: string[],
): GeneratedDataset {
  if (!config) {
    throw new Error("Configuration is required")
  }

  const safeChunks = Array.isArray(chunks) ? chunks : []
  const safeBlocks = Array.isArray(blocks) ? blocks : []

  let items: DatasetItem[] = []

  switch (config.datasetType) {
    case "qa_pairs":
      items = generateQAPairs(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "instruction_response":
      items = generateInstructionResponse(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "mcq":
      items = generateMCQ(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "completion":
      items = generateCompletion(safeChunks, config.includeMetadata)
      break
    case "summarization":
      items = generateSummarization(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "conversation":
      items = generateConversation(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "script_dialogue":
      items = generateScriptDialogue(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "evaluation":
      items = generateEvaluationSet(safeChunks, safeBlocks, config.includeMetadata)
      break
    case "raw_chunks":
    default:
      items = generateRawChunks(safeChunks, config.includeMetadata)
  }

  return {
    type: config.datasetType,
    format: config.exportFormat,
    items,
    metadata: {
      sourceFiles: fileNames || ["unknown.pdf"],
      generatedAt: new Date().toISOString(),
      totalItems: items.length,
      datasetType: config.datasetType,
      purpose: config.purpose,
    },
  }
}

export function exportDataset(dataset: GeneratedDataset, format: ExportFormat): string {
  if (!dataset?.items || !Array.isArray(dataset.items)) {
    return format === "csv" || format === "csv_metadata" || format === "txt_chunks" ? "" : "[]"
  }

  const validItems = dataset.items.filter(validateTrainingItem)

  switch (format) {
    case "openai_finetune": {
      const lines = validItems.map((item) => {
        const messages = [
          {
            role: "system",
            content: "You are a helpful assistant.",
          },
          {
            role: "user",
            content: safetyCleanForExport(String(item.question || item.instruction || item.prompt || item.input || "")),
          },
          {
            role: "assistant",
            content: safetyCleanForExport(String(item.answer || item.output || item.completion || item.response || "")),
          },
        ]
        return JSON.stringify({ messages })
      })
      return lines.join("\n")
    }

    case "llama_finetune":
    case "mistral_finetune": {
      const lines = validItems.map((item) => {
        const conversations = [
          {
            from: "human",
            value: safetyCleanForExport(String(item.question || item.instruction || item.prompt || "")),
          },
          {
            from: "assistant",
            value: safetyCleanForExport(String(item.answer || item.output || item.completion || item.response || "")),
          },
        ]
        return JSON.stringify({ conversations })
      })
      return lines.join("\n")
    }

    case "generic_instruct": {
      const lines = validItems.map((item) => {
        return JSON.stringify({
          instruction: safetyCleanForExport(String(item.question || item.instruction || item.prompt || "")),
          input: safetyCleanForExport(String(item.input || "")),
          output: safetyCleanForExport(String(item.answer || item.output || item.completion || item.response || "")),
        })
      })
      return lines.join("\n")
    }

    case "txt_chunks": {
      const chunks = validItems.map((item) => {
        const text = item.text || item.answer || item.output || item.completion || ""
        return safetyCleanForExport(String(text))
      })
      return chunks.filter((c) => c.length > 50).join("\n---\n")
    }

    case "jsonl":
      return validItems.map((item) => JSON.stringify(item)).join("\n")

    case "csv": {
      if (validItems.length === 0) return ""
      // Get only essential columns for basic CSV
      const essentialKeys = [
        "id",
        "question",
        "answer",
        "instruction",
        "input",
        "output",
        "text",
        "prompt",
        "completion",
      ]
      const headers = Object.keys(validItems[0]).filter(
        (k) =>
          essentialKeys.includes(k) ||
          !["source_file", "source_page", "chunk_id", "token_count", "block_type"].includes(k),
      )
      const rows = validItems.map((item) =>
        headers
          .map((h) => {
            const val = item[h]
            const str = typeof val === "object" ? JSON.stringify(val) : String(val ?? "")
            return `"${str.replace(/"/g, '""')}"`
          })
          .join(","),
      )
      return [headers.join(","), ...rows].join("\n")
    }

    case "csv_metadata": {
      if (validItems.length === 0) return ""
      const headers = Object.keys(validItems[0])
      const rows = validItems.map((item) =>
        headers
          .map((h) => {
            const val = item[h]
            const str = typeof val === "object" ? JSON.stringify(val) : String(val ?? "")
            return `"${str.replace(/"/g, '""')}"`
          })
          .join(","),
      )
      return [headers.join(","), ...rows].join("\n")
    }

    case "messages_array":
      return JSON.stringify(
        validItems.map((item) => ({
          messages: [
            { role: "system", content: "You are a helpful assistant." },
            { role: "user", content: String(item.question || item.instruction || item.prompt || "") },
            {
              role: "assistant",
              content: String(item.answer || item.output || item.completion || item.response || ""),
            },
          ],
        })),
        null,
        2,
      )

    case "chunked_vectors":
      return JSON.stringify(
        {
          vectors: validItems.map((item, idx) => ({
            id: item.id || `vec-${idx}`,
            text: String(item.text || item.answer || item.output || ""),
            metadata: {
              source_page: item.source_page,
              source_file: item.source_file,
              chunk_id: item.chunk_id,
              token_count: item.token_count,
            },
          })),
          total_chunks: validItems.length,
          embedding_model: "text-embedding-ada-002",
        },
        null,
        2,
      )

    case "json":
    default:
      return JSON.stringify(validItems, null, 2)
  }
}

export function exportDatasetWithFormat(dataset: GeneratedDataset, format: JsonFormatType): string {
  if (!dataset?.items || !Array.isArray(dataset.items)) {
    return "[]"
  }

  const items = dataset.items

  switch (format) {
    case "openai":
      return JSON.stringify(
        items.map((item) => ({
          messages: [
            {
              role: "system",
              content: "You are a helpful assistant that answers questions based on the provided context.",
            },
            { role: "user", content: String(item.question || item.instruction || item.prompt || "") },
            {
              role: "assistant",
              content: String(item.answer || item.output || item.completion || item.response || ""),
            },
          ],
        })),
        null,
        2,
      )

    case "anthropic":
      return JSON.stringify(
        items.map((item) => ({
          prompt: `\n\nHuman: ${String(item.question || item.instruction || item.prompt || "")}\n\nAssistant:`,
          completion: ` ${String(item.answer || item.output || item.completion || item.response || "")}`,
        })),
        null,
        2,
      )

    case "alpaca":
      return JSON.stringify(
        items.map((item, idx) => ({
          id: `alpaca-${idx}`,
          instruction: String(item.question || item.instruction || "Explain the following:"),
          input: String(item.input || ""),
          output: String(item.answer || item.output || item.completion || item.response || ""),
        })),
        null,
        2,
      )

    case "sharegpt":
      return JSON.stringify(
        items.map((item, idx) => ({
          id: `sharegpt-${idx}`,
          conversations: [
            {
              from: "human",
              value: String(item.question || item.instruction || item.prompt || ""),
            },
            {
              from: "gpt",
              value: String(item.answer || item.output || item.completion || item.response || ""),
            },
          ],
        })),
        null,
        2,
      )

    case "huggingface":
      return JSON.stringify(
        {
          version: "1.0.0",
          data: items.map((item, idx) => ({
            id: `hf-${idx}`,
            input: String(item.question || item.instruction || item.prompt || item.text || ""),
            output: String(item.answer || item.output || item.completion || item.response || item.summary || ""),
            metadata: {
              source_page: item.source_page,
              chunk_id: item.chunk_id,
              token_count: item.token_count,
              source_file: item.source_file,
            },
          })),
        },
        null,
        2,
      )

    case "chatml":
      return JSON.stringify(
        items.map((item, idx) => ({
          id: `chatml-${idx}`,
          text: `
          ${String(item.question || item.instruction || item.prompt || "")}
          ${String(item.answer || item.output || item.completion || item.response || "")}
          `,
        })),
        null,
        2,
      )

    default:
      return JSON.stringify(items, null, 2)
  }
}
