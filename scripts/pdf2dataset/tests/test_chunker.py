"""
Tests for chunking module
"""
import pytest
from ..chunker import Chunker, chunk_blocks, Chunk
from ..block_detector import Block, BlockType
from ..config import ChunkingConfig

@pytest.fixture
def sample_blocks():
    """Create sample blocks for testing"""
    return [
        Block(
            id="block_001",
            type=BlockType.CHAPTER,
            text="Chapter 1: Introduction\n\nThis is a long introduction that goes on for several paragraphs. " * 10,
            page_start=1,
            page_end=2,
            raw_text="raw",
            title="Introduction"
        ),
        Block(
            id="block_002",
            type=BlockType.THEOREM,
            text="Theorem 1.1: This is a theorem statement that is relatively short.",
            page_start=3,
            page_end=3,
            raw_text="raw",
            title="Theorem 1.1"
        ),
        Block(
            id="block_003",
            type=BlockType.PROOF,
            text="Proof: This is the proof of the theorem. It involves several steps. " * 20,
            page_start=3,
            page_end=4,
            raw_text="raw"
        ),
        Block(
            id="block_004",
            type=BlockType.PARAGRAPH,
            text="This is a regular paragraph with some content.",
            page_start=5,
            page_end=5,
            raw_text="raw"
        )
    ]

def test_chunk_basic(sample_blocks):
    """Test basic chunking"""
    chunks = chunk_blocks(sample_blocks)
    
    assert len(chunks) > 0
    assert all(isinstance(c, Chunk) for c in chunks)

def test_chunk_ids_unique(sample_blocks):
    """Test that chunk IDs are unique"""
    chunks = chunk_blocks(sample_blocks)
    
    ids = [c.id for c in chunks]
    assert len(ids) == len(set(ids))

def test_chunk_size_limit(sample_blocks):
    """Test that chunks respect size limits"""
    config = ChunkingConfig(chunk_chars=500)
    chunks = chunk_blocks(sample_blocks, config)
    
    # Most chunks should be under limit (with some tolerance)
    oversized = [c for c in chunks if len(c.text) > 750]  # 50% tolerance
    assert len(oversized) / len(chunks) < 0.2  # Less than 20% oversized

def test_chunk_overlap(sample_blocks):
    """Test chunk overlap configuration"""
    config = ChunkingConfig(chunk_chars=500, chunk_overlap=50)
    chunks = chunk_blocks(sample_blocks, config)
    
    # Check that chunks exist
    assert len(chunks) > 0

def test_chunk_boundary_respect(sample_blocks):
    """Test that semantic boundaries are respected"""
    config = ChunkingConfig(respect_boundaries=True)
    chunker = Chunker(config)
    chunks = chunker.chunk(sample_blocks)
    
    # Theorems should ideally be in single chunks
    theorem_chunks = [c for c in chunks if 'theorem' in c.metadata.get('type', '')]
    
    for tc in theorem_chunks:
        # Should not be split if small enough
        if len(tc.text) < config.chunk_chars * 1.5:
            assert 'is_split' not in tc.metadata or not tc.metadata['is_split']

def test_chunk_token_estimate(sample_blocks):
    """Test that token estimates are calculated"""
    chunks = chunk_blocks(sample_blocks)
    
    for chunk in chunks:
        assert chunk.token_estimate > 0
        # Rough check: tokens should be related to text length
        assert chunk.token_estimate <= len(chunk.text)

def test_chunk_page_range(sample_blocks):
    """Test that page ranges are set correctly"""
    chunks = chunk_blocks(sample_blocks)
    
    for chunk in chunks:
        assert chunk.page_start >= 1
        assert chunk.page_end >= chunk.page_start

def test_empty_blocks():
    """Test chunking with empty blocks"""
    blocks = []
    chunks = chunk_blocks(blocks)
    
    assert chunks == []

def test_single_small_block():
    """Test chunking with a single small block"""
    blocks = [
        Block(
            id="block_001",
            type=BlockType.PARAGRAPH,
            text="Short text.",
            page_start=1,
            page_end=1,
            raw_text="raw"
        )
    ]
    
    chunks = chunk_blocks(blocks)
    
    assert len(chunks) == 1
    assert chunks[0].text == "Short text."
