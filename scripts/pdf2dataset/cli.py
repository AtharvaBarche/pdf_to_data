"""
Command-line interface for pdf2dataset
"""
import argparse
import json
import sys
from pathlib import Path
from typing import List

from .config import (
    AppConfig, ExtractionConfig, ChunkingConfig, 
    DatasetConfig, LLMConfig, DATASET_TYPES, EXPORT_FORMATS
)
from .extractor import extract_pdf
from .block_detector import detect_blocks
from .chunker import chunk_blocks
from .dataset_generator import DatasetManager
from .llm_enhancer import LLMEnhancer
from .utils import ensure_dir

def create_parser() -> argparse.ArgumentParser:
    """Create CLI argument parser"""
    parser = argparse.ArgumentParser(
        prog="pdf2dataset",
        description="Convert PDF books into fine-tuning datasets for LLMs"
    )
    
    subparsers = parser.add_subparsers(dest="command", help="Commands")
    
    # Extract command
    extract_parser = subparsers.add_parser("extract", help="Extract text from PDF")
    extract_parser.add_argument("pdf_path", help="Path to PDF file")
    extract_parser.add_argument("--output", "-o", default="extracted.json", help="Output JSON file")
    extract_parser.add_argument("--ocr", action="store_true", help="Enable OCR for scanned pages")
    extract_parser.add_argument("--header-regex", default=None, help="Regex to remove headers/footers")
    
    # Preview command
    preview_parser = subparsers.add_parser("preview", help="Preview extracted content")
    preview_parser.add_argument("json_path", help="Path to extracted JSON file")
    preview_parser.add_argument("--blocks", "-b", type=int, default=10, help="Number of blocks to show")
    
    # Generate command
    gen_parser = subparsers.add_parser("generate", help="Generate dataset")
    gen_parser.add_argument("--input", "-i", required=True, help="Extracted JSON or PDF file")
    gen_parser.add_argument("--types", "-t", default="problem_solution,chapter_summary",
                          help=f"Dataset types: {', '.join(DATASET_TYPES)}")
    gen_parser.add_argument("--format", "-f", default="openai_chat",
                          help=f"Export format: {', '.join(EXPORT_FORMATS)}")
    gen_parser.add_argument("--out", "-o", default="./output", help="Output directory")
    gen_parser.add_argument("--llm", action="store_true", help="Enable LLM enhancement")
    gen_parser.add_argument("--chunk-size", type=int, default=1500, help="Chunk size in characters")
    gen_parser.add_argument("--train-split", type=float, default=0.9, help="Train split ratio")
    gen_parser.add_argument("--preview-count", type=int, default=5, help="Examples to preview")
    
    # Interactive command
    interactive_parser = subparsers.add_parser("interactive", help="Interactive mode")
    interactive_parser.add_argument("pdf_path", help="Path to PDF file")
    
    return parser

def cmd_extract(args):
    """Handle extract command"""
    print(f"📄 Extracting text from: {args.pdf_path}")
    
    config = ExtractionConfig(
        enable_ocr=args.ocr,
        header_footer_regex=args.header_regex or ExtractionConfig.header_footer_regex
    )
    
    doc = extract_pdf(args.pdf_path, config)
    
    # Detect blocks
    print("🔍 Detecting document structure...")
    blocks = detect_blocks(doc)
    
    # Prepare output
    output = {
        "source": doc.source_path,
        "title": doc.title,
        "total_pages": doc.total_pages,
        "warnings": doc.warnings,
        "blocks": [
            {
                "id": b.id,
                "type": b.type.value,
                "title": b.title,
                "text": b.text,
                "page_start": b.page_start,
                "page_end": b.page_end,
                "raw_text": b.raw_text
            }
            for b in blocks
        ]
    }
    
    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    print(f"✅ Extracted {len(blocks)} blocks to {args.output}")
    print(f"   Block types: {dict((t, sum(1 for b in blocks if b.type.value == t)) for t in set(b.type.value for b in blocks))}")
    
    if doc.warnings:
        print(f"⚠️  Warnings: {len(doc.warnings)}")
        for w in doc.warnings[:5]:
            print(f"   - {w}")

def cmd_preview(args):
    """Handle preview command"""
    with open(args.json_path) as f:
        data = json.load(f)
    
    print(f"\n📚 Document: {data.get('title', 'Unknown')}")
    print(f"   Source: {data.get('source', 'Unknown')}")
    print(f"   Total pages: {data.get('total_pages', 0)}")
    print(f"   Total blocks: {len(data.get('blocks', []))}")
    
    print(f"\n📝 First {args.blocks} blocks:\n" + "="*50)
    
    for block in data.get('blocks', [])[:args.blocks]:
        print(f"\n[{block['type'].upper()}] {block.get('title', '')}")
        print(f"Pages: {block['page_start']}-{block['page_end']}")
        print(f"Text preview: {block['text'][:200]}...")
        print("-"*40)

def cmd_generate(args):
    """Handle generate command"""
    # Parse types
    types = [t.strip() for t in args.types.split(",")]
    invalid_types = [t for t in types if t not in DATASET_TYPES]
    if invalid_types:
        print(f"❌ Invalid dataset types: {invalid_types}")
        print(f"   Available: {DATASET_TYPES}")
        sys.exit(1)
    
    # Check format
    if args.format not in EXPORT_FORMATS:
        print(f"❌ Invalid format: {args.format}")
        print(f"   Available: {EXPORT_FORMATS}")
        sys.exit(1)
    
    print(f"🚀 Generating dataset...")
    print(f"   Types: {types}")
    print(f"   Format: {args.format}")
    print(f"   Output: {args.out}")
    
    # Load or extract
    if args.input.endswith('.json'):
        with open(args.input) as f:
            data = json.load(f)
        from .block_detector import Block, BlockType
        blocks = [
            Block(
                id=b['id'],
                type=BlockType(b['type']),
                text=b['text'],
                page_start=b['page_start'],
                page_end=b['page_end'],
                raw_text=b['raw_text'],
                title=b.get('title')
            )
            for b in data['blocks']
        ]
        source_path = data.get('source', args.input)
    else:
        # Extract from PDF
        doc = extract_pdf(args.input)
        blocks = detect_blocks(doc)
        source_path = doc.source_path
    
    # Chunk
    chunking_config = ChunkingConfig(chunk_chars=args.chunk_size)
    chunks = chunk_blocks(blocks, chunking_config)
    print(f"📦 Created {len(chunks)} chunks")
    
    # Generate
    dataset_config = DatasetConfig(train_split=args.train_split)
    manager = DatasetManager(dataset_config)
    examples = manager.generate(blocks, chunks, types)
    print(f"📊 Generated {len(examples)} examples")
    
    # LLM enhancement
    used_llm = False
    if args.llm:
        print("🤖 Enhancing with LLM...")
        llm_config = LLMConfig(enabled=True)
        enhancer = LLMEnhancer(llm_config)
        results = enhancer.enhance(examples[:10])  # Limit for demo
        used_llm = len(results) > 0
        print(f"   Enhanced {len(results)} examples")
    
    # Save
    meta = manager.save_all(args.out, args.format, source_path, used_llm)
    
    print(f"\n✅ Dataset saved to {args.out}/")
    print(f"   train.jsonl: {meta['train_count']} examples")
    print(f"   valid.jsonl: {meta['valid_count']} examples")
    
    # Preview
    print(f"\n📋 Preview (first {args.preview_count} examples):\n" + "="*50)
    for ex in examples[:args.preview_count]:
        print(f"\n[{ex.type}] ID: {ex.id}")
        print(f"Instruction: {ex.instruction[:100]}...")
        print(f"Input: {ex.input_text[:150]}...")
        print(f"Output: {ex.output_text[:150]}...")
        print(f"Tokens: ~{ex.token_count}")
        print("-"*40)

def cmd_interactive(args):
    """Handle interactive command"""
    print("\n" + "="*60)
    print("🧙 MathBook → Dataset Interactive Mode")
    print("="*60)
    
    # Step 1: Extract
    print(f"\n📄 Step 1: Extracting from {args.pdf_path}...")
    
    enable_ocr = input("Enable OCR for scanned pages? [y/N]: ").lower() == 'y'
    config = ExtractionConfig(enable_ocr=enable_ocr)
    
    doc = extract_pdf(args.pdf_path, config)
    blocks = detect_blocks(doc)
    
    print(f"   ✅ Extracted {len(blocks)} blocks from {doc.total_pages} pages")
    
    # Step 2: Show blocks
    print(f"\n📝 Step 2: Review detected blocks")
    block_types = {}
    for b in blocks:
        t = b.type.value
        block_types[t] = block_types.get(t, 0) + 1
    
    print("   Block type distribution:")
    for t, count in sorted(block_types.items(), key=lambda x: -x[1]):
        print(f"     {t}: {count}")
    
    # Step 3: Choose types
    print(f"\n📊 Step 3: Choose dataset types")
    print(f"   Available: {', '.join(DATASET_TYPES)}")
    types_input = input("   Enter types (comma-separated) or 'all': ").strip()
    
    if types_input.lower() == 'all':
        types = DATASET_TYPES
    else:
        types = [t.strip() for t in types_input.split(",")]
    
    # Step 4: Choose format
    print(f"\n📁 Step 4: Choose export format")
    print(f"   Available: {', '.join(EXPORT_FORMATS)}")
    format_ = input("   Enter format [openai_chat]: ").strip() or "openai_chat"
    
    # Step 5: LLM enhancement
    print(f"\n🤖 Step 5: LLM Enhancement")
    enable_llm = input("   Enable LLM enhancement? [y/N]: ").lower() == 'y'
    
    # Step 6: Generate
    print(f"\n🚀 Step 6: Generating dataset...")
    
    chunks = chunk_blocks(blocks)
    manager = DatasetManager()
    examples = manager.generate(blocks, chunks, types)
    
    if enable_llm:
        enhancer = LLMEnhancer(LLMConfig(enabled=True))
        enhancer.enhance(examples[:10])
    
    output_dir = input("\n   Output directory [./output]: ").strip() or "./output"
    meta = manager.save_all(output_dir, format_, doc.source_path, enable_llm)
    
    print(f"\n✅ Done! Dataset saved to {output_dir}/")
    print(f"   Examples: {meta['total_examples']}")
    print(f"   Train: {meta['train_count']}, Valid: {meta['valid_count']}")

def main():
    """Main entry point"""
    parser = create_parser()
    args = parser.parse_args()
    
    if not args.command:
        parser.print_help()
        sys.exit(1)
    
    commands = {
        "extract": cmd_extract,
        "preview": cmd_preview,
        "generate": cmd_generate,
        "interactive": cmd_interactive
    }
    
    try:
        commands[args.command](args)
    except FileNotFoundError as e:
        print(f"❌ File not found: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Error: {e}")
        raise

if __name__ == "__main__":
    main()
