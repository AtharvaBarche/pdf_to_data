"""
pdf2dataset - Convert PDF books into fine-tuning datasets
"""
from .config import AppConfig, DATASET_TYPES, EXPORT_FORMATS
from .extractor import PDFExtractor, extract_pdf
from .block_detector import BlockDetector, detect_blocks, Block, BlockType
from .chunker import Chunker, chunk_blocks, Chunk
from .dataset_generator import DatasetManager, DatasetExample, GENERATORS, EXPORTERS
from .llm_enhancer import LLMEnhancer

__version__ = "1.0.0"
__all__ = [
    "AppConfig",
    "DATASET_TYPES", 
    "EXPORT_FORMATS",
    "PDFExtractor",
    "extract_pdf",
    "BlockDetector",
    "detect_blocks",
    "Block",
    "BlockType",
    "Chunker",
    "chunk_blocks",
    "Chunk",
    "DatasetManager",
    "DatasetExample",
    "LLMEnhancer",
]
