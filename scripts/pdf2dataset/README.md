# 📚 MathBook → Dataset (pdf2dataset)

Convert PDF math books into fine-tuning datasets for LLMs. Supports multiple dataset types and export formats.

## ⚠️ Legal Notice

**Only use books you own, public domain texts, or texts you have permission to use.**

## Features

- 📄 **PDF Extraction**: Text extraction with PyMuPDF, optional OCR for scanned pages
- 🔍 **Structure Detection**: Automatic detection of chapters, theorems, definitions, problems, solutions
- 🧩 **Smart Chunking**: Semantic-aware chunking with configurable size and overlap
- 📊 **Multiple Dataset Types**: Problem-solution pairs, Q&A, summaries, and more
- 📁 **Export Formats**: OpenAI, HuggingFace, LLaMA/Alpaca compatible JSONL
- 🤖 **LLM Enhancement**: Optional GPT-powered content enrichment
- 🌐 **Web UI**: Simple browser interface for non-technical users
- 💻 **CLI**: Full command-line interface for automation

## Installation

\`\`\`bash
# Clone the repository
git clone https://github.com/your-repo/pdf2dataset.git
cd pdf2dataset

# Install dependencies
pip install -r requirements.txt

# Optional: Install Tesseract for OCR
# Ubuntu/Debian: sudo apt-get install tesseract-ocr
# macOS: brew install tesseract
\`\`\`

## Quick Start

### CLI Usage

\`\`\`bash
# Extract text from PDF
python -m pdf2dataset extract path/to/book.pdf -o extracted.json

# Preview extracted content
python -m pdf2dataset preview extracted.json --blocks 20

# Generate dataset
python -m pdf2dataset generate \
  --input extracted.json \
  --types problem_solution,chapter_summary \
  --format openai_chat \
  --out ./my_dataset

# Interactive mode (guided)
python -m pdf2dataset interactive path/to/book.pdf
\`\`\`

### Web UI

\`\`\`bash
# Start web server
python -m pdf2dataset.web_server

# Open http://localhost:8000 in your browser
\`\`\`

### Docker

\`\`\`bash
# Build image
docker build -t pdf2dataset .

# Run web server
docker run -p 8000:8000 pdf2dataset

# Run CLI command
docker run -v $(pwd)/data:/data pdf2dataset \
  python -m pdf2dataset extract /data/book.pdf -o /data/extracted.json
\`\`\`

## Dataset Types

| Type | Description |
|------|-------------|
| `problem_solution` | Problem → Solution pairs |
| `exercise_hints` | Exercise → Hints + Steps |
| `chapter_summary` | Chapter content → Summary |
| `theorem_proof` | Theorem → Intuition/Proof |
| `formula_explanation` | LaTeX formula → Plain explanation |
| `mcq` | Multiple choice questions |
| `conversational_qa` | Q&A conversation pairs |
| `style_imitation` | Style transfer training data |

## Export Formats

### OpenAI Classic Fine-tune

\`\`\`json
{"prompt": "Solve the following problem:\n\nx + 5 = 10\n", "completion": " x = 5\n###"}
\`\`\`

### OpenAI Chat Fine-tune

\`\`\`json
{"messages": [{"role": "user", "content": "Solve: x + 5 = 10"}, {"role": "assistant", "content": "x = 5"}]}
\`\`\`

### HuggingFace / LLaMA-Alpaca

\`\`\`json
{"instruction": "Solve the problem", "input": "x + 5 = 10", "output": "x = 5"}
\`\`\`

## Output Structure

\`\`\`
output/
├── train.jsonl      # Training examples
├── valid.jsonl      # Validation examples  
├── meta.json        # Metadata and stats
├── manifest.csv     # Example → page mapping
└── chunks/          # Raw chunk files
    ├── problem_solution_abc123.txt
    └── ...
\`\`\`

## LLM Enhancement

Enable GPT-powered content improvement:

\`\`\`bash
# Set API key
export OPENAI_API_KEY="sk-..."

# Generate with enhancement
python -m pdf2dataset generate \
  --input book.pdf \
  --types problem_solution \
  --llm \
  --out ./enhanced_dataset
\`\`\`

## Configuration

Key configuration options:

| Option | Default | Description |
|--------|---------|-------------|
| `--chunk-size` | 1500 | Characters per chunk |
| `--train-split` | 0.9 | Train/valid ratio |
| `--ocr` | false | Enable OCR for scanned pages |
| `--llm` | false | Enable LLM enhancement |

## Example: Fine-tuning OpenAI

\`\`\`bash
# 1. Generate dataset
python -m pdf2dataset generate \
  --input calculus_book.pdf \
  --types problem_solution \
  --format openai_chat \
  --out ./calculus_dataset

# 2. Upload to OpenAI
openai api files.create \
  -f ./calculus_dataset/train.jsonl \
  -p fine-tune

# 3. Create fine-tune job
openai api fine_tunes.create \
  -t file-abc123 \
  -m gpt-4o-mini-2024-07-18
\`\`\`

## Example Output

### Problem-Solution (train.jsonl)

\`\`\`json
{"messages":[{"role":"user","content":"Solve the following problem step by step:\n\nProblem 3.1: Find the derivative of f(x) = x³ + 2x² - 5x + 1"},{"role":"assistant","content":"To find the derivative, we apply the power rule to each term:\n\nf(x) = x³ + 2x² - 5x + 1\n\nf'(x) = 3x² + 4x - 5\n\nTherefore, f'(x) = 3x² + 4x - 5"}]}
{"messages":[{"role":"user","content":"Solve the following problem step by step:\n\nProblem 3.2: Evaluate the integral ∫(2x + 3)dx"},{"role":"assistant","content":"We integrate term by term:\n\n∫(2x + 3)dx = ∫2x dx + ∫3 dx\n= x² + 3x + C\n\nwhere C is the constant of integration."}]}
\`\`\`

### Chapter Summary

\`\`\`json
{"messages":[{"role":"user","content":"Summarize the key points of this chapter:\n\nChapter 3: Differentiation\n\nThis chapter covers the fundamental rules of differentiation..."},{"role":"assistant","content":"Key points:\n• The derivative measures instantaneous rate of change\n• Power rule: d/dx(xⁿ) = nxⁿ⁻¹\n• Chain rule for composite functions\n• Product and quotient rules"}]}
\`\`\`

## Testing

\`\`\`bash
# Run all tests
pytest

# Run with coverage
pytest --cov=pdf2dataset

# Run specific test file
pytest tests/test_extractor.py -v
\`\`\`

## API Reference

### Python API

\`\`\`python
from pdf2dataset import (
    extract_pdf, 
    detect_blocks, 
    chunk_blocks, 
    DatasetManager
)

# Extract
doc = extract_pdf("book.pdf")

# Detect structure
blocks = detect_blocks(doc)

# Chunk
chunks = chunk_blocks(blocks)

# Generate dataset
manager = DatasetManager()
examples = manager.generate(blocks, chunks, ["problem_solution"])
manager.save_all("./output", "openai_chat")
\`\`\`

## Troubleshooting

### OCR not working
- Ensure Tesseract is installed: `tesseract --version`
- For math-heavy PDFs, consider using Mathpix API

### Low quality extraction
- Try different chunk sizes
- Enable LLM enhancement for better outputs
- Check if PDF is text-based vs. scanned

### Memory issues with large PDFs
- Process in smaller batches
- Reduce chunk overlap
- Use the CLI instead of web UI

## License

MIT License - See LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Submit a pull request
\`\`\`
