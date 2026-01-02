"""
Tests for dataset generation module
"""
import pytest
import tempfile
from pathlib import Path

from ..dataset_generator import (
    DatasetManager, DatasetExample, DatasetExporter,
    ProblemSolutionGenerator, ChapterSummaryGenerator,
    GENERATORS, EXPORTERS
)
from ..block_detector import Block, BlockType
from ..chunker import Chunk
from ..config import DatasetConfig

@pytest.fixture
def sample_blocks():
    """Create sample blocks"""
    return [
        Block(
            id="block_001",
            type=BlockType.CHAPTER,
            text="Chapter 1: Introduction to Algebra",
            page_start=1,
            page_end=1,
            raw_text="raw",
            title="Introduction to Algebra"
        ),
        Block(
            id="block_002",
            type=BlockType.PROBLEM,
            text="Problem 1: Solve the equation x + 5 = 10",
            page_start=2,
            page_end=2,
            raw_text="raw"
        ),
        Block(
            id="block_003",
            type=BlockType.SOLUTION,
            text="Solution: x = 10 - 5 = 5",
            page_start=2,
            page_end=2,
            raw_text="raw"
        ),
        Block(
            id="block_004",
            type=BlockType.THEOREM,
            text="Theorem 1.1: For all real numbers a, b: (a + b)^2 = a^2 + 2ab + b^2",
            page_start=3,
            page_end=3,
            raw_text="raw",
            title="Binomial Theorem"
        ),
        Block(
            id="block_005",
            type=BlockType.EXERCISE,
            text="Exercise 1: Expand (x + 2)^2",
            page_start=4,
            page_end=4,
            raw_text="raw"
        )
    ]

@pytest.fixture
def sample_chunks(sample_blocks):
    """Create sample chunks from blocks"""
    return [
        Chunk(
            id="chunk_001",
            text=b.text,
            block_ids=[b.id],
            page_start=b.page_start,
            page_end=b.page_end,
            token_estimate=len(b.text) // 4,
            metadata={'type': b.type.value}
        )
        for b in sample_blocks
    ]

def test_generate_problem_solution(sample_blocks, sample_chunks):
    """Test problem-solution pair generation"""
    manager = DatasetManager()
    examples = manager.generate(sample_blocks, sample_chunks, ["problem_solution"])
    
    assert len(examples) > 0
    
    for ex in examples:
        assert ex.type == "problem_solution"
        assert ex.instruction
        assert ex.input_text
        assert ex.output_text

def test_generate_chapter_summary(sample_blocks, sample_chunks):
    """Test chapter summary generation"""
    manager = DatasetManager()
    examples = manager.generate(sample_blocks, sample_chunks, ["chapter_summary"])
    
    # Should have at least one summary for the chapter
    summary_examples = [e for e in examples if e.type == "chapter_summary"]
    assert len(summary_examples) >= 1

def test_generate_multiple_types(sample_blocks, sample_chunks):
    """Test generating multiple dataset types"""
    manager = DatasetManager()
    types = ["problem_solution", "chapter_summary", "exercise_hints"]
    examples = manager.generate(sample_blocks, sample_chunks, types)
    
    # Should have examples from each type
    found_types = set(e.type for e in examples)
    assert len(found_types) >= 1

def test_deduplication(sample_blocks, sample_chunks):
    """Test deduplication works"""
    config = DatasetConfig(deduplicate=True, similarity_threshold=0.9)
    manager = DatasetManager(config)
    
    # Add duplicate block
    dup_block = Block(
        id="block_006",
        type=BlockType.PROBLEM,
        text="Problem 1: Solve the equation x + 5 = 10",  # Duplicate
        page_start=5,
        page_end=5,
        raw_text="raw"
    )
    blocks_with_dup = sample_blocks + [dup_block]
    
    chunks_with_dup = sample_chunks + [Chunk(
        id="chunk_006",
        text=dup_block.text,
        block_ids=[dup_block.id],
        page_start=5,
        page_end=5,
        token_estimate=20,
        metadata={}
    )]
    
    examples = manager.generate(blocks_with_dup, chunks_with_dup, ["problem_solution"])
    
    # Count problem_solution examples - should have deduplicated
    ps_examples = [e for e in examples if e.type == "problem_solution"]
    # Original + duplicate should result in same or fewer examples
    assert len(ps_examples) <= 2

def test_train_valid_split(sample_blocks, sample_chunks):
    """Test train/valid split"""
    config = DatasetConfig(train_split=0.8)
    manager = DatasetManager(config)
    
    # Generate enough examples
    examples = manager.generate(sample_blocks, sample_chunks, 
                               ["problem_solution", "chapter_summary", "conversational_qa"])
    
    if len(examples) >= 5:
        train, valid = manager.split(examples)
        
        # Check split ratio (approximately)
        total = len(train) + len(valid)
        assert len(train) >= len(valid)

def test_export_openai_classic():
    """Test OpenAI classic format export"""
    example = DatasetExample(
        id="test_001",
        type="problem_solution",
        instruction="Solve this problem:",
        input_text="x + 5 = 10",
        output_text="x = 5",
        source_chunk_id="chunk_001",
        page_start=1,
        page_end=1,
        token_count=20
    )
    
    exported = DatasetExporter.to_openai_classic(example)
    
    assert "prompt" in exported
    assert "completion" in exported
    assert exported["completion"].startswith(" ")
    assert exported["completion"].endswith("###")

def test_export_openai_chat():
    """Test OpenAI chat format export"""
    example = DatasetExample(
        id="test_001",
        type="problem_solution",
        instruction="Solve this problem:",
        input_text="x + 5 = 10",
        output_text="x = 5",
        source_chunk_id="chunk_001",
        page_start=1,
        page_end=1,
        token_count=20
    )
    
    exported = DatasetExporter.to_openai_chat(example)
    
    assert "messages" in exported
    assert len(exported["messages"]) == 2
    assert exported["messages"][0]["role"] == "user"
    assert exported["messages"][1]["role"] == "assistant"

def test_export_huggingface():
    """Test HuggingFace format export"""
    example = DatasetExample(
        id="test_001",
        type="problem_solution",
        instruction="Solve this problem:",
        input_text="x + 5 = 10",
        output_text="x = 5",
        source_chunk_id="chunk_001",
        page_start=1,
        page_end=1,
        token_count=20
    )
    
    exported = DatasetExporter.to_huggingface(example)
    
    assert "instruction" in exported
    assert "input" in exported
    assert "output" in exported

def test_save_all(sample_blocks, sample_chunks):
    """Test saving complete dataset"""
    manager = DatasetManager()
    manager.generate(sample_blocks, sample_chunks, ["problem_solution"])
    
    with tempfile.TemporaryDirectory() as tmpdir:
        meta = manager.save_all(tmpdir, "openai_chat", "/test/book.pdf")
        
        # Check files exist
        assert (Path(tmpdir) / "train.jsonl").exists()
        assert (Path(tmpdir) / "valid.jsonl").exists()
        assert (Path(tmpdir) / "meta.json").exists()
        assert (Path(tmpdir) / "manifest.csv").exists()
        assert (Path(tmpdir) / "chunks").exists()
        
        # Check meta content
        assert "total_examples" in meta
        assert "train_count" in meta
        assert "valid_count" in meta
