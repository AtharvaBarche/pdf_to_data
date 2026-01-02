export type TrainingPurpose =
  | "qa_finetuning" // Q&A pairs for chatbot/QA model training
  | "script_writing" // Script/dialogue generation training
  | "rag_learning" // RAG/retrieval augmented generation
  | "summarization" // Text summarization training
  | "dialogue_modeling" // Multi-turn conversation modeling
  | "evaluation_sets" // Evaluation/test sets for benchmarking
  | "quantitative_questions" // Quantitative questions for training

export type DatasetType =
  | "qa_pairs"
  | "instruction_response"
  | "conversation"
  | "mcq"
  | "completion"
  | "summarization"
  | "raw_chunks"
  | "script_dialogue"
  | "evaluation"
  | "quantitative_questions"

export type ExportFormat =
  | "json"
  | "jsonl"
  | "csv"
  | "csv_metadata"
  | "messages_array"
  | "chunked_vectors"
  | "openai_finetune"
  | "llama_finetune"
  | "mistral_finetune"
  | "generic_instruct"
  | "txt_chunks"

export type JsonFormatType = "standard" | "openai" | "anthropic" | "alpaca" | "sharegpt" | "huggingface" | "chatml"

export interface UploadedFile {
  id: string
  file: File
  name: string
  size: number
  status: "pending" | "processing" | "completed" | "error"
  progress: number
  error?: string
  extractedData?: ExtractedFileData
}

export interface ExtractedFileData {
  fileName: string
  fileSize: number
  pageCount: number
  totalText: string
  chunks: TextChunk[]
  blocks: ContentBlock[]
}

export interface TextChunk {
  id: string
  text: string
  type: "paragraph" | "heading" | "list" | "code" | "table" | "dialogue"
  page: number
  startLine: number
  endLine: number
  tokenCount: number
  sourceFile?: string
}

export interface ContentBlock {
  id: string
  type:
    | "chapter"
    | "section"
    | "definition"
    | "theorem"
    | "example"
    | "exercise"
    | "note"
    | "summary"
    | "dialogue"
    | "scene"
  title: string
  content: string
  page: number
  sourceFile?: string
}

export interface DatasetItem {
  [key: string]: unknown
}

export interface GeneratedDataset {
  type: string
  format: string
  items: DatasetItem[]
  metadata: {
    sourceFiles: string[]
    generatedAt: string
    totalItems: number
    datasetType: string
    purpose: TrainingPurpose
  }
}

export interface GenerationConfig {
  purpose: TrainingPurpose
  datasetType: DatasetType
  chunkSize: number
  chunkOverlap: number
  exportFormat: ExportFormat
  llmEnhance: boolean
  includeMetadata: boolean
  splitDataset?: boolean
  splitRatio?: number // 0-1, e.g. 0.9 for 90% train / 10% test
  zipExport?: boolean
}

export const PURPOSE_CONFIG: Record<
  TrainingPurpose,
  {
    label: string
    description: string
    icon: string
    recommendedDatasetTypes: DatasetType[]
    defaultDatasetType: DatasetType
    features: string[]
  }
> = {
  qa_finetuning: {
    label: "Q&A Fine-tuning",
    description: "Train chatbots and question-answering models",
    icon: "MessageSquare",
    recommendedDatasetTypes: ["qa_pairs", "instruction_response"],
    defaultDatasetType: "qa_pairs",
    features: ["Question generation", "Answer extraction", "Context pairing"],
  },
  script_writing: {
    label: "Script Writing",
    description: "Train models for screenplay and dialogue generation",
    icon: "Film",
    recommendedDatasetTypes: ["script_dialogue", "conversation"],
    defaultDatasetType: "script_dialogue",
    features: ["Scene detection", "Character extraction", "Dialogue formatting"],
  },
  rag_learning: {
    label: "RAG / Book Learning",
    description: "Create embeddings and chunks for retrieval systems",
    icon: "BookOpen",
    recommendedDatasetTypes: ["raw_chunks", "qa_pairs"],
    defaultDatasetType: "raw_chunks",
    features: ["Semantic chunking", "Vector-ready output", "Metadata preservation"],
  },
  summarization: {
    label: "Summarization",
    description: "Train text summarization models",
    icon: "FileText",
    recommendedDatasetTypes: ["summarization", "completion"],
    defaultDatasetType: "summarization",
    features: ["Long-form extraction", "Summary generation", "Abstractive pairs"],
  },
  dialogue_modeling: {
    label: "Dialogue Modeling",
    description: "Train multi-turn conversation models",
    icon: "Users",
    recommendedDatasetTypes: ["conversation", "script_dialogue"],
    defaultDatasetType: "conversation",
    features: ["Turn detection", "Context windows", "Role assignment"],
  },
  evaluation_sets: {
    label: "Evaluation Sets",
    description: "Create benchmark and test datasets",
    icon: "CheckSquare",
    recommendedDatasetTypes: ["evaluation", "mcq"],
    defaultDatasetType: "evaluation",
    features: ["Ground truth pairs", "Difficulty grading", "Category tagging"],
  },
  quantitative_questions: {
    label: "Quantitative Questions",
    description: "Train models with quantitative questions",
    icon: "List",
    recommendedDatasetTypes: ["quantitative_questions", "mcq"],
    defaultDatasetType: "quantitative_questions",
    features: ["Option generation", "Answer validation", "Question categorization"],
  },
}

export interface SyntheticVariant {
  type: "paraphrased" | "extended" | "questioned" | "explained" | "simplified"
  text: string
  confidence: number
}

export interface QualityMetrics {
  averageTokenLength: number
  tokenLengthRange: { min: number; max: number }
  instructionDiversity: number
  readabilityScore: number
  redundancyPercentage: number
  noiseLevel: number
  emptyFieldPercentage: number
  validSamplePercentage: number
  qualityScore: number
}

export interface DatasetStats {
  totalSamples: number
  totalTokens: number
  averageTokensPerSample: number
  dataQualityScore: number
  estimatedCost: number
  estimatedTime: number
}

export interface QuantitativeQuestion {
  id: string
  question: string
  options: string[]
  answer: string | null
  source_page: number | null
  extracted_at: string
  validation_status: "valid" | "invalid" | "suspicious"
}

export interface CleaningReport {
  totalProcessed: number
  validQuestions: number
  invalidQuestions: number
  rejectedReasons: Record<string, number>
  questions: QuantitativeQuestion[]
  warnings: string[]
}

export type { ExpandedDatasetItem } from "../synthetic-expansion"
