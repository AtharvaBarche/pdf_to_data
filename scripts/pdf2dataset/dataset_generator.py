"""
Dataset generation module
"""
import json
import random
from typing import List, Dict, Optional, Callable, Any
from dataclasses import dataclass, field
from pathlib import Path
from abc import ABC, abstractmethod

from .config import DatasetConfig, LLMConfig, DATASET_TYPES, EXPORT_FORMATS
from .block_detector import Block, BlockType
from .chunker import Chunk
from .utils import (
    compute_hash, similarity_score, save_jsonl, 
    ensure_dir, estimate_tokens
)

@dataclass
class DatasetExample:
    """A single dataset example"""
    id: str
    type: str
    instruction: str
    input_text: str
    output_text: str
    source_chunk_id: str
    page_start: int
    page_end: int
    token_count: int
    metadata: Dict = field(default_factory=dict)

class BaseGenerator(ABC):
    """Base class for dataset generators"""
    
    @abstractmethod
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        pass
    
    def _create_example(self, type_: str, instruction: str, input_text: str, 
                       output_text: str, chunk: Chunk, **kwargs) -> DatasetExample:
        example_id = f"{type_}_{compute_hash(input_text + output_text)}"
        return DatasetExample(
            id=example_id,
            type=type_,
            instruction=instruction,
            input_text=input_text,
            output_text=output_text,
            source_chunk_id=chunk.id,
            page_start=chunk.page_start,
            page_end=chunk.page_end,
            token_count=estimate_tokens(instruction + input_text + output_text),
            metadata=kwargs
        )

class ProblemSolutionGenerator(BaseGenerator):
    """Generate problem → solution pairs"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        # Find problem-solution pairs in blocks
        problem_blocks = [b for b in blocks if b.type in [BlockType.PROBLEM, BlockType.EXERCISE]]
        solution_blocks = [b for b in blocks if b.type == BlockType.SOLUTION]
        
        # Match problems with solutions
        for prob in problem_blocks:
            # Find corresponding solution (usually follows the problem)
            prob_idx = blocks.index(prob)
            solution = None
            
            for sol in solution_blocks:
                sol_idx = blocks.index(sol)
                if sol_idx > prob_idx and sol_idx - prob_idx <= 3:
                    solution = sol
                    break
            
            # Find the chunk containing this problem
            prob_chunk = next((c for c in chunks if prob.id in c.block_ids), None)
            
            if prob_chunk:
                if solution:
                    output = solution.text
                else:
                    # Generate placeholder or use heuristic
                    output = self._generate_heuristic_solution(prob.text)
                
                examples.append(self._create_example(
                    type_="problem_solution",
                    instruction="Solve the following problem step by step:",
                    input_text=prob.text,
                    output_text=output,
                    chunk=prob_chunk,
                    has_explicit_solution=solution is not None
                ))
        
        return examples
    
    def _generate_heuristic_solution(self, problem: str) -> str:
        return "[Solution required - this problem needs manual review or LLM enhancement]"

class ExerciseHintsGenerator(BaseGenerator):
    """Generate exercise → hints → solution"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        exercise_blocks = [b for b in blocks if b.type == BlockType.EXERCISE]
        
        for ex in exercise_blocks:
            ex_chunk = next((c for c in chunks if ex.id in c.block_ids), None)
            if not ex_chunk:
                continue
            
            # Generate hints from the exercise text
            hints = self._extract_hints(ex.text)
            
            examples.append(self._create_example(
                type_="exercise_hints",
                instruction="Provide hints and a step-by-step approach for this exercise:",
                input_text=ex.text,
                output_text=hints,
                chunk=ex_chunk
            ))
        
        return examples
    
    def _extract_hints(self, text: str) -> str:
        # Heuristic hint generation
        hints = ["Hint 1: Identify the key variables and relationships in the problem.",
                "Hint 2: Consider what formulas or theorems might apply.",
                "Hint 3: Work through the problem systematically."]
        return "\n".join(hints)

class ChapterSummaryGenerator(BaseGenerator):
    """Generate chapter → summary pairs"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        chapter_blocks = [b for b in blocks if b.type == BlockType.CHAPTER]
        
        for chap in chapter_blocks:
            # Collect all content in this chapter
            chapter_content = self._collect_chapter_content(chap, blocks)
            
            # Find chunks for this chapter
            chap_chunks = [c for c in chunks if chap.id in c.block_ids]
            main_chunk = chap_chunks[0] if chap_chunks else chunks[0]
            
            summary = self._generate_summary(chapter_content)
            
            examples.append(self._create_example(
                type_="chapter_summary",
                instruction="Summarize the key points of this chapter:",
                input_text=chapter_content[:3000],  # Truncate for context
                output_text=summary,
                chunk=main_chunk,
                chapter_title=chap.title
            ))
        
        return examples
    
    def _collect_chapter_content(self, chapter: Block, blocks: List[Block]) -> str:
        content = [chapter.text]
        for block in blocks:
            if block.parent_id == chapter.id:
                content.append(block.text)
        return "\n\n".join(content)
    
    def _generate_summary(self, content: str) -> str:
        # Extract first sentences as heuristic summary
        sentences = content.split('.')[:5]
        return "Key points:\n" + "\n".join(f"• {s.strip()}." for s in sentences if s.strip())

class TheoremProofGenerator(BaseGenerator):
    """Generate theorem → intuition/proof summary"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        theorem_types = [BlockType.THEOREM, BlockType.LEMMA, BlockType.DEFINITION]
        theorem_blocks = [b for b in blocks if b.type in theorem_types]
        proof_blocks = [b for b in blocks if b.type == BlockType.PROOF]
        
        for thm in theorem_blocks:
            thm_chunk = next((c for c in chunks if thm.id in c.block_ids), None)
            if not thm_chunk:
                continue
            
            # Find associated proof
            thm_idx = blocks.index(thm)
            proof = None
            for p in proof_blocks:
                p_idx = blocks.index(p)
                if p_idx > thm_idx and p_idx - thm_idx <= 2:
                    proof = p
                    break
            
            explanation = self._generate_explanation(thm, proof)
            
            examples.append(self._create_example(
                type_="theorem_proof",
                instruction=f"Explain the intuition and key ideas behind this {thm.type.value}:",
                input_text=thm.text,
                output_text=explanation,
                chunk=thm_chunk,
                has_proof=proof is not None
            ))
        
        return examples
    
    def _generate_explanation(self, theorem: Block, proof: Optional[Block]) -> str:
        explanation = f"This {theorem.type.value} states:\n{theorem.text}\n\n"
        explanation += "Intuition: [This requires domain expertise or LLM enhancement]\n"
        if proof:
            explanation += f"\nProof sketch: {proof.text[:500]}..."
        return explanation

class FormulaExplanationGenerator(BaseGenerator):
    """Generate formula → explanation pairs"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        formula_blocks = [b for b in blocks if b.type == BlockType.FORMULA]
        
        for formula in formula_blocks:
            form_chunk = next((c for c in chunks if formula.id in c.block_ids), None)
            if not form_chunk:
                continue
            
            explanation = self._explain_formula(formula.text)
            
            examples.append(self._create_example(
                type_="formula_explanation",
                instruction="Explain this mathematical formula in plain language:",
                input_text=formula.text,
                output_text=explanation,
                chunk=form_chunk
            ))
        
        return examples
    
    def _explain_formula(self, formula: str) -> str:
        return "[Formula explanation requires mathematical expertise or LLM enhancement]"

class MCQGenerator(BaseGenerator):
    """Extract and format multiple choice questions"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        mcq_blocks = [b for b in blocks if b.type == BlockType.MCQ]
        
        for mcq in mcq_blocks:
            mcq_chunk = next((c for c in chunks if mcq.id in c.block_ids), None)
            if not mcq_chunk:
                continue
            
            options = mcq.metadata.get('options', {})
            formatted_output = self._format_mcq_output(mcq.text, options)
            
            examples.append(self._create_example(
                type_="mcq",
                instruction="Answer the following multiple choice question:",
                input_text=mcq.text,
                output_text=formatted_output,
                chunk=mcq_chunk,
                options=options
            ))
        
        return examples
    
    def _format_mcq_output(self, question: str, options: Dict) -> str:
        return "The correct answer is: [Requires answer key or LLM analysis]"

class ConversationalQAGenerator(BaseGenerator):
    """Generate conversational Q&A pairs"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        for chunk in chunks:
            if len(chunk.text) < 100:
                continue
            
            qa_pairs = self._generate_qa_from_content(chunk.text)
            
            for q, a in qa_pairs:
                examples.append(self._create_example(
                    type_="conversational_qa",
                    instruction="",
                    input_text=q,
                    output_text=a,
                    chunk=chunk
                ))
        
        return examples
    
    def _generate_qa_from_content(self, content: str) -> List[tuple]:
        # Heuristic Q&A generation
        sentences = content.split('.')
        qa_pairs = []
        
        for i, sent in enumerate(sentences[:3]):
            if len(sent) > 30:
                q = f"What does the text say about {sent.split()[:3]}...?"
                a = sent.strip() + "."
                qa_pairs.append((q, a))
        
        return qa_pairs

class StyleImitationGenerator(BaseGenerator):
    """Generate style imitation pairs"""
    
    def generate(self, blocks: List[Block], chunks: List[Chunk]) -> List[DatasetExample]:
        examples = []
        
        for chunk in chunks:
            if len(chunk.text) < 200:
                continue
            
            examples.append(self._create_example(
                type_="style_imitation",
                instruction="Write in the style of this mathematical text:",
                input_text="Topic: " + chunk.text[:100] + "...",
                output_text=chunk.text,
                chunk=chunk
            ))
        
        return examples

# Generator registry
GENERATORS: Dict[str, type] = {
    "problem_solution": ProblemSolutionGenerator,
    "exercise_hints": ExerciseHintsGenerator,
    "chapter_summary": ChapterSummaryGenerator,
    "theorem_proof": TheoremProofGenerator,
    "formula_explanation": FormulaExplanationGenerator,
    "mcq": MCQGenerator,
    "conversational_qa": ConversationalQAGenerator,
    "style_imitation": StyleImitationGenerator,
}

class DatasetExporter:
    """Export datasets in various formats"""
    
    @staticmethod
    def to_openai_classic(example: DatasetExample) -> Dict:
        prompt = example.instruction
        if example.input_text:
            prompt += f"\n\n{example.input_text}"
        return {
            "prompt": prompt + "\n",
            "completion": " " + example.output_text + "\n###"
        }
    
    @staticmethod
    def to_openai_chat(example: DatasetExample) -> Dict:
        user_content = example.instruction
        if example.input_text:
            user_content += f"\n\n{example.input_text}"
        return {
            "messages": [
                {"role": "user", "content": user_content},
                {"role": "assistant", "content": example.output_text}
            ]
        }
    
    @staticmethod
    def to_huggingface(example: DatasetExample) -> Dict:
        return {
            "instruction": example.instruction,
            "input": example.input_text,
            "output": example.output_text
        }
    
    @staticmethod
    def to_llama_alpaca(example: DatasetExample) -> Dict:
        return {
            "instruction": example.instruction,
            "input": example.input_text,
            "output": example.output_text
        }

EXPORTERS: Dict[str, Callable] = {
    "openai_classic": DatasetExporter.to_openai_classic,
    "openai_chat": DatasetExporter.to_openai_chat,
    "huggingface": DatasetExporter.to_huggingface,
    "llama_alpaca": DatasetExporter.to_llama_alpaca,
}

class DatasetManager:
    """Main class to manage dataset generation"""
    
    def __init__(self, config: DatasetConfig = None):
        self.config = config or DatasetConfig()
        self.examples: List[DatasetExample] = []
    
    def generate(self, blocks: List[Block], chunks: List[Chunk], 
                types: List[str] = None) -> List[DatasetExample]:
        """Generate dataset examples"""
        types = types or DATASET_TYPES
        self.examples = []
        
        for type_ in types:
            if type_ in GENERATORS:
                generator = GENERATORS[type_]()
                type_examples = generator.generate(blocks, chunks)
                self.examples.extend(type_examples)
        
        if self.config.deduplicate:
            self.examples = self._deduplicate(self.examples)
        
        return self.examples
    
    def _deduplicate(self, examples: List[DatasetExample]) -> List[DatasetExample]:
        """Remove near-duplicate examples"""
        unique = []
        seen_hashes = set()
        
        for ex in examples:
            text_hash = compute_hash(ex.input_text + ex.output_text)
            
            if text_hash in seen_hashes:
                continue
            
            # Check similarity with existing
            is_duplicate = False
            for existing in unique:
                sim = similarity_score(
                    ex.input_text + ex.output_text,
                    existing.input_text + existing.output_text
                )
                if sim > self.config.similarity_threshold:
                    is_duplicate = True
                    break
            
            if not is_duplicate:
                unique.append(ex)
                seen_hashes.add(text_hash)
        
        return unique
    
    def split(self, examples: List[DatasetExample] = None) -> tuple:
        """Split examples into train/valid sets"""
        examples = examples or self.examples
        random.shuffle(examples)
        
        split_idx = int(len(examples) * self.config.train_split)
        train = examples[:split_idx]
        valid = examples[split_idx:]
        
        return train, valid
    
    def export(self, examples: List[DatasetExample], format_: str, 
               output_path: Path) -> None:
        """Export examples in specified format"""
        if format_ not in EXPORTERS:
            raise ValueError(f"Unknown format: {format_}")
        
        exporter = EXPORTERS[format_]
        exported = [exporter(ex) for ex in examples]
        save_jsonl(exported, output_path)
    
    def save_all(self, output_dir: str, format_: str = "openai_chat",
                source_path: str = "", used_llm: bool = False) -> Dict:
        """Save complete dataset with all files"""
        out_path = Path(output_dir)
        ensure_dir(out_path)
        ensure_dir(out_path / "chunks")
        
        train, valid = self.split()
        
        # Save train/valid
        self.export(train, format_, out_path / "train.jsonl")
        self.export(valid, format_, out_path / "valid.jsonl")
        
        # Save chunks
        for i, ex in enumerate(self.examples):
            chunk_path = out_path / "chunks" / f"{ex.id}.txt"
            with open(chunk_path, 'w') as f:
                f.write(ex.input_text + "\n---\n" + ex.output_text)
        
        # Save metadata
        meta = {
            "source": source_path,
            "date": str(Path(output_dir).stat().st_mtime if Path(output_dir).exists() else ""),
            "total_examples": len(self.examples),
            "train_count": len(train),
            "valid_count": len(valid),
            "format": format_,
            "used_llm": used_llm,
            "types_generated": list(set(ex.type for ex in self.examples)),
            "warnings": []
        }
        
        with open(out_path / "meta.json", 'w') as f:
            json.dump(meta, f, indent=2)
        
        # Save manifest
        manifest_rows = ["example_id,type,page_start,page_end,token_count"]
        for ex in self.examples:
            manifest_rows.append(f"{ex.id},{ex.type},{ex.page_start},{ex.page_end},{ex.token_count}")
        
        with open(out_path / "manifest.csv", 'w') as f:
            f.write("\n".join(manifest_rows))
        
        return meta
