"""
Configuration settings for pdf2dataset
"""
from dataclasses import dataclass, field
from typing import Optional, List
import os

@dataclass
class ExtractionConfig:
    """PDF extraction configuration"""
    enable_ocr: bool = False
    ocr_engine: str = "tesseract"  # tesseract or mathpix
    mathpix_app_id: Optional[str] = None
    mathpix_app_key: Optional[str] = None
    header_footer_regex: str = r"^(Page\s*\d+|\d+\s*$|Chapter\s+\d+\s*$)"
    preserve_latex: bool = True

@dataclass
class ChunkingConfig:
    """Chunking configuration"""
    chunk_chars: int = 1500
    chunk_overlap: int = 100
    respect_boundaries: bool = True  # Keep semantic boundaries

@dataclass
class DatasetConfig:
    """Dataset generation configuration"""
    train_split: float = 0.9
    valid_split: float = 0.1
    deduplicate: bool = True
    similarity_threshold: float = 0.85

@dataclass
class LLMConfig:
    """LLM enhancement configuration"""
    enabled: bool = False
    api_key: Optional[str] = field(default_factory=lambda: os.getenv("OPENAI_API_KEY"))
    model: str = "gpt-4o-mini"
    rate_limit_rpm: int = 20
    cache_enabled: bool = True
    cache_dir: str = ".llm_cache"

@dataclass
class AppConfig:
    """Main application configuration"""
    extraction: ExtractionConfig = field(default_factory=ExtractionConfig)
    chunking: ChunkingConfig = field(default_factory=ChunkingConfig)
    dataset: DatasetConfig = field(default_factory=DatasetConfig)
    llm: LLMConfig = field(default_factory=LLMConfig)
    output_dir: str = "./output"
    
# Dataset types available
DATASET_TYPES = [
    "problem_solution",
    "exercise_hints",
    "chapter_summary",
    "theorem_proof",
    "formula_explanation",
    "mcq",
    "conversational_qa",
    "style_imitation"
]

# Export formats available
EXPORT_FORMATS = [
    "openai_classic",
    "openai_chat",
    "huggingface",
    "llama_alpaca"
]
