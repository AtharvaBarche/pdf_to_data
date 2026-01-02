"""
PDF text extraction module
"""
import fitz  # PyMuPDF
import re
from typing import List, Dict, Optional, Tuple
from pathlib import Path
from dataclasses import dataclass
from .config import ExtractionConfig
from .utils import clean_text, preserve_latex, detect_math_content

@dataclass
class PageContent:
    """Content extracted from a single page"""
    page_num: int
    text: str
    has_images: bool
    has_math: bool
    raw_text: str

@dataclass
class ExtractedDocument:
    """Complete extracted document"""
    source_path: str
    title: Optional[str]
    pages: List[PageContent]
    total_pages: int
    warnings: List[str]

class PDFExtractor:
    """Extract text from PDF files"""
    
    def __init__(self, config: ExtractionConfig = None):
        self.config = config or ExtractionConfig()
        self.warnings: List[str] = []
    
    def extract(self, pdf_path: str) -> ExtractedDocument:
        """Extract text from PDF file"""
        path = Path(pdf_path)
        if not path.exists():
            raise FileNotFoundError(f"PDF file not found: {pdf_path}")
        
        doc = fitz.open(pdf_path)
        pages: List[PageContent] = []
        self.warnings = []
        
        for page_num in range(len(doc)):
            page = doc[page_num]
            page_content = self._extract_page(page, page_num + 1)
            pages.append(page_content)
        
        # Try to extract title from metadata or first page
        title = doc.metadata.get("title") or self._detect_title(pages)
        
        doc.close()
        
        return ExtractedDocument(
            source_path=str(path.absolute()),
            title=title,
            pages=pages,
            total_pages=len(pages),
            warnings=self.warnings
        )
    
    def _extract_page(self, page: fitz.Page, page_num: int) -> PageContent:
        """Extract content from a single page"""
        raw_text = page.get_text("text")
        
        # Check if page has images (might need OCR)
        has_images = len(page.get_images()) > 0
        
        # Check if mostly image-based (scanned)
        if len(raw_text.strip()) < 50 and has_images:
            if self.config.enable_ocr:
                raw_text = self._perform_ocr(page)
            else:
                self.warnings.append(f"Page {page_num} appears scanned but OCR disabled")
        
        # Clean text
        text = self._clean_page_text(raw_text, page_num)
        has_math = detect_math_content(text)
        
        return PageContent(
            page_num=page_num,
            text=text,
            has_images=has_images,
            has_math=has_math,
            raw_text=raw_text
        )
    
    def _clean_page_text(self, text: str, page_num: int) -> str:
        """Clean page text removing headers/footers"""
        lines = text.split('\n')
        cleaned_lines = []
        
        header_footer_pattern = re.compile(self.config.header_footer_regex, re.IGNORECASE)
        
        for i, line in enumerate(lines):
            line = line.strip()
            
            # Skip likely headers/footers (first/last few lines matching pattern)
            if i < 3 or i > len(lines) - 3:
                if header_footer_pattern.match(line):
                    continue
                # Skip standalone page numbers
                if re.match(r'^\d{1,4}$', line):
                    continue
            
            cleaned_lines.append(line)
        
        return clean_text('\n'.join(cleaned_lines))
    
    def _perform_ocr(self, page: fitz.Page) -> str:
        """Perform OCR on page (placeholder for Tesseract/Mathpix)"""
        # This would integrate with Tesseract or Mathpix
        # For now, return placeholder
        try:
            import pytesseract
            from PIL import Image
            import io
            
            # Render page to image
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
            img_data = pix.tobytes("png")
            img = Image.open(io.BytesIO(img_data))
            
            # Perform OCR
            text = pytesseract.image_to_string(img)
            return text
        except ImportError:
            self.warnings.append("Tesseract not available for OCR")
            return ""
    
    def _detect_title(self, pages: List[PageContent]) -> Optional[str]:
        """Try to detect document title from first page"""
        if not pages:
            return None
        
        first_page = pages[0].text
        lines = first_page.split('\n')
        
        # Look for prominent text in first few lines
        for line in lines[:10]:
            line = line.strip()
            # Title heuristics: longer than 3 chars, not all numbers
            if len(line) > 3 and not line.isdigit():
                # Prefer lines that look like titles
                if len(line) < 100 and not line.endswith('.'):
                    return line
        
        return None

def extract_pdf(pdf_path: str, config: ExtractionConfig = None) -> ExtractedDocument:
    """Convenience function to extract PDF"""
    extractor = PDFExtractor(config)
    return extractor.extract(pdf_path)
