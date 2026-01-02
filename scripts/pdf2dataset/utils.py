"""
Utility functions for pdf2dataset
"""
import re
import json
import hashlib
from typing import List, Dict, Any, Optional
from pathlib import Path
import unicodedata

def clean_text(text: str) -> str:
    """Clean and normalize text while preserving LaTeX"""
    # Normalize unicode
    text = unicodedata.normalize("NFKC", text)
    # Remove excessive whitespace but preserve line breaks
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

def preserve_latex(text: str) -> str:
    """Ensure LaTeX markers are preserved"""
    # Common LaTeX patterns to preserve
    latex_patterns = [
        (r'\$\$(.+?)\$\$', r'$$\1$$'),  # Display math
        (r'\$(.+?)\$', r'$\1$'),  # Inline math
        (r'\\[$$\[](.+?)\\[$$\]]', lambda m: m.group(0)),  # $$ $$ and \[ \]
        (r'\\begin\{equation\}(.+?)\\end\{equation\}', lambda m: m.group(0)),
    ]
    return text

def detect_math_content(text: str) -> bool:
    """Detect if text contains mathematical content"""
    math_indicators = [
        r'\$.*\$',
        r'\\[$$\[].*\\[$$\]]',
        r'\\begin\{',
        r'\\frac',
        r'\\sum',
        r'\\int',
        r'\\sqrt',
        r'\\alpha|\\beta|\\gamma',
        r'≤|≥|≠|∈|∀|∃|∞',
    ]
    for pattern in math_indicators:
        if re.search(pattern, text):
            return True
    return False

def compute_hash(text: str) -> str:
    """Compute hash for deduplication"""
    return hashlib.md5(text.encode()).hexdigest()[:16]

def similarity_score(text1: str, text2: str) -> float:
    """Compute simple similarity score between two texts"""
    words1 = set(text1.lower().split())
    words2 = set(text2.lower().split())
    if not words1 or not words2:
        return 0.0
    intersection = words1 & words2
    union = words1 | words2
    return len(intersection) / len(union)

def estimate_tokens(text: str) -> int:
    """Estimate token count (rough approximation)"""
    # Rough estimate: 1 token ≈ 4 characters for English
    return len(text) // 4

def save_jsonl(data: List[Dict], filepath: Path):
    """Save data as JSONL file"""
    with open(filepath, 'w', encoding='utf-8') as f:
        for item in data:
            f.write(json.dumps(item, ensure_ascii=False) + '\n')

def load_jsonl(filepath: Path) -> List[Dict]:
    """Load data from JSONL file"""
    data = []
    with open(filepath, 'r', encoding='utf-8') as f:
        for line in f:
            if line.strip():
                data.append(json.loads(line))
    return data

def ensure_dir(path: Path):
    """Ensure directory exists"""
    path.mkdir(parents=True, exist_ok=True)

def format_page_range(start: int, end: int) -> str:
    """Format page range for display"""
    if start == end:
        return f"p.{start}"
    return f"pp.{start}-{end}"
