"""
Tests for block detection module
"""
import pytest
from ..block_detector import BlockDetector, BlockType, Block, detect_blocks
from ..extractor import ExtractedDocument, PageContent

@pytest.fixture
def sample_document():
    """Create a sample extracted document"""
    pages = [
        PageContent(
            page_num=1,
            text="""Chapter 1: Calculus Fundamentals

This chapter introduces the basic concepts of calculus.

1.1 Limits

Definition 1.1: The limit of a function f(x) as x approaches a is L.

Theorem 1.1: If f is continuous at a, then lim f(x) = f(a).

Proof: By the epsilon-delta definition...""",
            has_images=False,
            has_math=True,
            raw_text="raw"
        ),
        PageContent(
            page_num=2,
            text="""Example 1.1: Find the limit of x^2 as x approaches 2.

Solution: We substitute x = 2 to get 2^2 = 4.

Exercise 1.1: Find the limit of (x^2 - 1)/(x - 1) as x approaches 1.

Problem 1.2: Prove that the limit of sin(x)/x as x approaches 0 is 1.""",
            has_images=False,
            has_math=True,
            raw_text="raw"
        )
    ]
    
    return ExtractedDocument(
        source_path="/test/book.pdf",
        title="Calculus Book",
        pages=pages,
        total_pages=2,
        warnings=[]
    )

def test_detect_chapter(sample_document):
    """Test chapter detection"""
    blocks = detect_blocks(sample_document)
    
    chapter_blocks = [b for b in blocks if b.type == BlockType.CHAPTER]
    assert len(chapter_blocks) >= 1
    assert any("Calculus" in (b.title or "") for b in chapter_blocks)

def test_detect_definition(sample_document):
    """Test definition detection"""
    blocks = detect_blocks(sample_document)
    
    def_blocks = [b for b in blocks if b.type == BlockType.DEFINITION]
    assert len(def_blocks) >= 1

def test_detect_theorem(sample_document):
    """Test theorem detection"""
    blocks = detect_blocks(sample_document)
    
    thm_blocks = [b for b in blocks if b.type == BlockType.THEOREM]
    assert len(thm_blocks) >= 1

def test_detect_proof(sample_document):
    """Test proof detection"""
    blocks = detect_blocks(sample_document)
    
    proof_blocks = [b for b in blocks if b.type == BlockType.PROOF]
    assert len(proof_blocks) >= 1

def test_detect_example(sample_document):
    """Test example detection"""
    blocks = detect_blocks(sample_document)
    
    ex_blocks = [b for b in blocks if b.type == BlockType.EXAMPLE]
    assert len(ex_blocks) >= 1

def test_detect_exercise(sample_document):
    """Test exercise detection"""
    blocks = detect_blocks(sample_document)
    
    ex_blocks = [b for b in blocks if b.type == BlockType.EXERCISE]
    assert len(ex_blocks) >= 1

def test_detect_problem(sample_document):
    """Test problem detection"""
    blocks = detect_blocks(sample_document)
    
    prob_blocks = [b for b in blocks if b.type == BlockType.PROBLEM]
    assert len(prob_blocks) >= 1

def test_detect_solution(sample_document):
    """Test solution detection"""
    blocks = detect_blocks(sample_document)
    
    sol_blocks = [b for b in blocks if b.type == BlockType.SOLUTION]
    assert len(sol_blocks) >= 1

def test_block_ids_unique(sample_document):
    """Test that all block IDs are unique"""
    blocks = detect_blocks(sample_document)
    
    ids = [b.id for b in blocks]
    assert len(ids) == len(set(ids))

def test_block_page_range(sample_document):
    """Test that blocks have valid page ranges"""
    blocks = detect_blocks(sample_document)
    
    for block in blocks:
        assert block.page_start >= 1
        assert block.page_end >= block.page_start

def test_mcq_detection():
    """Test MCQ detection"""
    pages = [
        PageContent(
            page_num=1,
            text="""Question 1: What is the derivative of x^2?

(A) x
(B) 2x
(C) x^2
(D) 2x^2

The correct answer is (B).""",
            has_images=False,
            has_math=True,
            raw_text="raw"
        )
    ]
    
    doc = ExtractedDocument(
        source_path="/test/mcq.pdf",
        title="MCQ Test",
        pages=pages,
        total_pages=1,
        warnings=[]
    )
    
    blocks = detect_blocks(doc)
    mcq_blocks = [b for b in blocks if b.type == BlockType.MCQ]
    
    assert len(mcq_blocks) >= 1
    if mcq_blocks:
        assert 'options' in mcq_blocks[0].metadata
