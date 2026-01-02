"""
Document structure detection module
"""
import re
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass, field
from enum import Enum
from .extractor import ExtractedDocument, PageContent

class BlockType(Enum):
    """Types of document blocks"""
    CHAPTER = "chapter"
    SECTION = "section"
    SUBSECTION = "subsection"
    THEOREM = "theorem"
    LEMMA = "lemma"
    DEFINITION = "definition"
    PROOF = "proof"
    EXAMPLE = "example"
    EXERCISE = "exercise"
    PROBLEM = "problem"
    SOLUTION = "solution"
    PARAGRAPH = "paragraph"
    FORMULA = "formula"
    MCQ = "mcq"
    UNKNOWN = "unknown"

@dataclass
class Block:
    """A structural block in the document"""
    id: str
    type: BlockType
    text: str
    page_start: int
    page_end: int
    raw_text: str
    title: Optional[str] = None
    parent_id: Optional[str] = None
    children: List[str] = field(default_factory=list)
    metadata: Dict = field(default_factory=dict)

class BlockDetector:
    """Detect document structure and create blocks"""
    
    # Regex patterns for different block types
    PATTERNS = {
        BlockType.CHAPTER: [
            r'^Chapter\s+(\d+|[IVXLC]+)[.:]\s*(.*)$',
            r'^CHAPTER\s+(\d+|[IVXLC]+)[.:]\s*(.*)$',
            r'^(\d+)\.\s+([A-Z][^.]+)$',
        ],
        BlockType.SECTION: [
            r'^(\d+\.\d+)\s+(.+)$',
            r'^Section\s+(\d+\.\d+)[.:]\s*(.*)$',
        ],
        BlockType.SUBSECTION: [
            r'^(\d+\.\d+\.\d+)\s+(.+)$',
        ],
        BlockType.THEOREM: [
            r'^Theorem\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^THEOREM\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.LEMMA: [
            r'^Lemma\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^LEMMA\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.DEFINITION: [
            r'^Definition\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^DEFINITION\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.PROOF: [
            r'^Proof[.:]?\s*(.*)$',
            r'^PROOF[.:]?\s*(.*)$',
        ],
        BlockType.EXAMPLE: [
            r'^Example\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^EXAMPLE\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.EXERCISE: [
            r'^Exercise\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^EXERCISE\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.PROBLEM: [
            r'^Problem\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^PROBLEM\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
        ],
        BlockType.SOLUTION: [
            r'^Solution\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^SOLUTION\s*(\d+\.?\d*)?[.:]?\s*(.*)$',
            r'^Answer[.:]?\s*(.*)$',
        ],
    }
    
    # MCQ detection patterns
    MCQ_PATTERNS = [
        r'$$[A-D]$$\s+',
        r'^[A-D]\.\s+',
        r'^[a-d]\)\s+',
    ]
    
    def __init__(self):
        self.blocks: List[Block] = []
        self.block_counter = 0
    
    def detect(self, document: ExtractedDocument) -> List[Block]:
        """Detect blocks in the document"""
        self.blocks = []
        self.block_counter = 0
        
        # Combine all pages into segments
        segments = self._segment_pages(document.pages)
        
        # Process each segment
        current_parent: Optional[Block] = None
        
        for segment in segments:
            block_type, title = self._detect_block_type(segment['text'])
            
            block = Block(
                id=self._generate_id(),
                type=block_type,
                text=segment['text'],
                page_start=segment['page_start'],
                page_end=segment['page_end'],
                raw_text=segment['raw_text'],
                title=title
            )
            
            # Set parent relationship
            if block_type in [BlockType.CHAPTER]:
                current_parent = block
            elif current_parent and block_type != BlockType.CHAPTER:
                block.parent_id = current_parent.id
                current_parent.children.append(block.id)
            
            # Check for MCQ
            if self._is_mcq(segment['text']):
                block.type = BlockType.MCQ
                block.metadata['options'] = self._extract_mcq_options(segment['text'])
            
            self.blocks.append(block)
        
        return self.blocks
    
    def _segment_pages(self, pages: List[PageContent]) -> List[Dict]:
        """Segment pages into logical blocks"""
        segments = []
        current_segment = {
            'text': '',
            'raw_text': '',
            'page_start': 1,
            'page_end': 1
        }
        
        for page in pages:
            paragraphs = self._split_into_paragraphs(page.text)
            
            for para in paragraphs:
                # Check if this starts a new block
                block_type, _ = self._detect_block_type(para)
                
                if block_type != BlockType.PARAGRAPH and current_segment['text']:
                    # Save current segment and start new one
                    segments.append(current_segment)
                    current_segment = {
                        'text': para,
                        'raw_text': para,
                        'page_start': page.page_num,
                        'page_end': page.page_num
                    }
                else:
                    # Continue current segment
                    if current_segment['text']:
                        current_segment['text'] += '\n\n' + para
                        current_segment['raw_text'] += '\n\n' + para
                    else:
                        current_segment['text'] = para
                        current_segment['raw_text'] = para
                        current_segment['page_start'] = page.page_num
                    current_segment['page_end'] = page.page_num
        
        # Don't forget the last segment
        if current_segment['text']:
            segments.append(current_segment)
        
        return segments
    
    def _split_into_paragraphs(self, text: str) -> List[str]:
        """Split text into paragraphs"""
        # Split on double newlines or significant markers
        paragraphs = re.split(r'\n\s*\n', text)
        return [p.strip() for p in paragraphs if p.strip()]
    
    def _detect_block_type(self, text: str) -> Tuple[BlockType, Optional[str]]:
        """Detect the type of a text block"""
        first_line = text.split('\n')[0].strip()
        
        for block_type, patterns in self.PATTERNS.items():
            for pattern in patterns:
                match = re.match(pattern, first_line, re.IGNORECASE)
                if match:
                    title = match.group(2) if len(match.groups()) > 1 else match.group(1)
                    return block_type, title
        
        # Check for formula blocks
        if self._is_formula_block(text):
            return BlockType.FORMULA, None
        
        return BlockType.PARAGRAPH, None
    
    def _is_formula_block(self, text: str) -> bool:
        """Check if text is primarily a formula"""
        # High ratio of math markers
        math_chars = len(re.findall(r'[\$\\{}^_]', text))
        if len(text) > 0 and math_chars / len(text) > 0.3:
            return True
        
        # Contains display math
        if re.search(r'\$\$.*\$\$', text, re.DOTALL):
            return True
        if re.search(r'\\begin\{(equation|align|gather)', text):
            return True
        
        return False
    
    def _is_mcq(self, text: str) -> bool:
        """Check if text is a multiple choice question"""
        for pattern in self.MCQ_PATTERNS:
            matches = re.findall(pattern, text)
            if len(matches) >= 3:  # At least 3 options
                return True
        return False
    
    def _extract_mcq_options(self, text: str) -> Dict:
        """Extract MCQ options from text"""
        options = {}
        
        # Try different option formats
        for pattern in [r'$$([A-D])$$\s*([^(]+)', r'([A-D])\.\s*([^A-D.]+)', r'([a-d])\)\s*([^a-d)]+)']:
            matches = re.findall(pattern, text)
            if matches:
                for letter, content in matches:
                    options[letter.upper()] = content.strip()
                break
        
        return options
    
    def _generate_id(self) -> str:
        """Generate unique block ID"""
        self.block_counter += 1
        return f"block_{self.block_counter:04d}"

def detect_blocks(document: ExtractedDocument) -> List[Block]:
    """Convenience function to detect blocks"""
    detector = BlockDetector()
    return detector.detect(document)
