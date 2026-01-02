"""
Text chunking module
"""
from typing import List, Dict, Optional
from dataclasses import dataclass
from .config import ChunkingConfig
from .block_detector import Block, BlockType
from .utils import estimate_tokens

@dataclass
class Chunk:
    """A chunk of text for dataset generation"""
    id: str
    text: str
    block_ids: List[str]
    page_start: int
    page_end: int
    token_estimate: int
    metadata: Dict

class Chunker:
    """Chunk blocks into appropriately sized pieces"""
    
    def __init__(self, config: ChunkingConfig = None):
        self.config = config or ChunkingConfig()
        self.chunk_counter = 0
    
    def chunk(self, blocks: List[Block]) -> List[Chunk]:
        """Chunk blocks into pieces of appropriate size"""
        chunks = []
        self.chunk_counter = 0
        
        if self.config.respect_boundaries:
            chunks = self._chunk_with_boundaries(blocks)
        else:
            chunks = self._chunk_simple(blocks)
        
        return chunks
    
    def _chunk_with_boundaries(self, blocks: List[Block]) -> List[Chunk]:
        """Chunk while respecting semantic boundaries"""
        chunks = []
        
        for block in blocks:
            # Blocks that should stay together
            if block.type in [BlockType.THEOREM, BlockType.LEMMA, BlockType.DEFINITION,
                            BlockType.PROOF, BlockType.EXAMPLE, BlockType.MCQ]:
                # Keep these as single chunks if possible
                if len(block.text) <= self.config.chunk_chars * 1.5:
                    chunks.append(self._create_chunk(
                        text=block.text,
                        block_ids=[block.id],
                        page_start=block.page_start,
                        page_end=block.page_end,
                        metadata={'type': block.type.value, 'title': block.title}
                    ))
                else:
                    # Split large blocks
                    sub_chunks = self._split_block(block)
                    chunks.extend(sub_chunks)
            else:
                # Regular blocks can be split more freely
                if len(block.text) <= self.config.chunk_chars:
                    chunks.append(self._create_chunk(
                        text=block.text,
                        block_ids=[block.id],
                        page_start=block.page_start,
                        page_end=block.page_end,
                        metadata={'type': block.type.value, 'title': block.title}
                    ))
                else:
                    sub_chunks = self._split_block(block)
                    chunks.extend(sub_chunks)
        
        return chunks
    
    def _chunk_simple(self, blocks: List[Block]) -> List[Chunk]:
        """Simple chunking without boundary respect"""
        # Combine all text
        combined_text = '\n\n'.join(b.text for b in blocks)
        
        chunks = []
        start = 0
        
        while start < len(combined_text):
            end = start + self.config.chunk_chars
            
            # Try to break at paragraph boundary
            if end < len(combined_text):
                # Look for paragraph break
                break_point = combined_text.rfind('\n\n', start, end)
                if break_point > start + self.config.chunk_chars // 2:
                    end = break_point
                else:
                    # Look for sentence break
                    for punct in ['. ', '? ', '! ']:
                        break_point = combined_text.rfind(punct, start, end)
                        if break_point > start + self.config.chunk_chars // 2:
                            end = break_point + 1
                            break
            
            chunk_text = combined_text[start:end].strip()
            
            if chunk_text:
                # Find which blocks this chunk spans
                block_ids = self._find_spanning_blocks(blocks, chunk_text)
                page_range = self._find_page_range(blocks, block_ids)
                
                chunks.append(self._create_chunk(
                    text=chunk_text,
                    block_ids=block_ids,
                    page_start=page_range[0],
                    page_end=page_range[1],
                    metadata={}
                ))
            
            # Move start with overlap
            start = end - self.config.chunk_overlap
            if start < 0:
                start = 0
            if start >= len(combined_text):
                break
        
        return chunks
    
    def _split_block(self, block: Block) -> List[Chunk]:
        """Split a single block into multiple chunks"""
        chunks = []
        text = block.text
        start = 0
        
        while start < len(text):
            end = start + self.config.chunk_chars
            
            if end < len(text):
                # Look for good break point
                for delimiter in ['\n\n', '\n', '. ', ', ']:
                    break_point = text.rfind(delimiter, start, end)
                    if break_point > start + self.config.chunk_chars // 2:
                        end = break_point + len(delimiter)
                        break
            
            chunk_text = text[start:end].strip()
            
            if chunk_text:
                chunks.append(self._create_chunk(
                    text=chunk_text,
                    block_ids=[block.id],
                    page_start=block.page_start,
                    page_end=block.page_end,
                    metadata={
                        'type': block.type.value,
                        'title': block.title,
                        'is_split': True
                    }
                ))
            
            start = end - self.config.chunk_overlap
            if start <= 0 or start >= len(text):
                break
        
        return chunks
    
    def _create_chunk(self, text: str, block_ids: List[str], 
                     page_start: int, page_end: int, metadata: Dict) -> Chunk:
        """Create a chunk object"""
        self.chunk_counter += 1
        return Chunk(
            id=f"chunk_{self.chunk_counter:04d}",
            text=text,
            block_ids=block_ids,
            page_start=page_start,
            page_end=page_end,
            token_estimate=estimate_tokens(text),
            metadata=metadata
        )
    
    def _find_spanning_blocks(self, blocks: List[Block], text: str) -> List[str]:
        """Find which blocks a text chunk spans"""
        block_ids = []
        for block in blocks:
            if block.text[:100] in text or text[:100] in block.text:
                block_ids.append(block.id)
        return block_ids or [blocks[0].id] if blocks else []
    
    def _find_page_range(self, blocks: List[Block], block_ids: List[str]) -> tuple:
        """Find page range for given block IDs"""
        pages = []
        for block in blocks:
            if block.id in block_ids:
                pages.extend([block.page_start, block.page_end])
        return (min(pages), max(pages)) if pages else (1, 1)

def chunk_blocks(blocks: List[Block], config: ChunkingConfig = None) -> List[Chunk]:
    """Convenience function to chunk blocks"""
    chunker = Chunker(config)
    return chunker.chunk(blocks)
