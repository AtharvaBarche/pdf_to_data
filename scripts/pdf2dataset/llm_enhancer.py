"""
LLM-based enhancement module
"""
import os
import json
import hashlib
import time
from typing import List, Dict, Optional
from pathlib import Path
from dataclasses import dataclass

from .config import LLMConfig
from .dataset_generator import DatasetExample
from .utils import ensure_dir

@dataclass
class EnhancementResult:
    """Result of LLM enhancement"""
    original_id: str
    enhanced_output: str
    model_used: str
    cached: bool

class LLMEnhancer:
    """Enhance dataset examples using LLM"""
    
    def __init__(self, config: LLMConfig = None):
        self.config = config or LLMConfig()
        self.client = None
        self.cache: Dict[str, str] = {}
        self._load_cache()
    
    def _init_client(self):
        """Initialize OpenAI client"""
        if self.client is not None:
            return
        
        if not self.config.api_key:
            raise ValueError("OpenAI API key not found. Set OPENAI_API_KEY environment variable.")
        
        try:
            from openai import OpenAI
            self.client = OpenAI(api_key=self.config.api_key)
        except ImportError:
            raise ImportError("openai package not installed. Run: pip install openai")
    
    def _load_cache(self):
        """Load cached responses"""
        if not self.config.cache_enabled:
            return
        
        cache_file = Path(self.config.cache_dir) / "cache.json"
        if cache_file.exists():
            with open(cache_file) as f:
                self.cache = json.load(f)
    
    def _save_cache(self):
        """Save cache to disk"""
        if not self.config.cache_enabled:
            return
        
        cache_dir = Path(self.config.cache_dir)
        ensure_dir(cache_dir)
        
        with open(cache_dir / "cache.json", 'w') as f:
            json.dump(self.cache, f)
    
    def _get_cache_key(self, prompt: str) -> str:
        """Generate cache key for prompt"""
        return hashlib.md5(prompt.encode()).hexdigest()
    
    def enhance(self, examples: List[DatasetExample], 
               enhancement_type: str = "improve") -> List[EnhancementResult]:
        """Enhance examples using LLM"""
        if not self.config.enabled:
            return []
        
        self._init_client()
        results = []
        
        for i, example in enumerate(examples):
            # Rate limiting
            if i > 0 and i % self.config.rate_limit_rpm == 0:
                time.sleep(60)
            
            prompt = self._build_prompt(example, enhancement_type)
            cache_key = self._get_cache_key(prompt)
            
            # Check cache
            if cache_key in self.cache:
                results.append(EnhancementResult(
                    original_id=example.id,
                    enhanced_output=self.cache[cache_key],
                    model_used=self.config.model,
                    cached=True
                ))
                continue
            
            # Call LLM
            try:
                response = self._call_llm(prompt)
                
                # Cache result
                self.cache[cache_key] = response
                self._save_cache()
                
                results.append(EnhancementResult(
                    original_id=example.id,
                    enhanced_output=response,
                    model_used=self.config.model,
                    cached=False
                ))
            except Exception as e:
                print(f"LLM enhancement failed for {example.id}: {e}")
        
        return results
    
    def _build_prompt(self, example: DatasetExample, enhancement_type: str) -> str:
        """Build prompt for LLM enhancement"""
        prompts = {
            "improve": f"""Improve and polish the following response for a math education dataset.
Make it clearer, more educational, and ensure mathematical accuracy.

Original instruction: {example.instruction}
Input: {example.input_text}
Original output: {example.output_text}

Provide an improved output:""",
            
            "qa_generate": f"""Generate a high-quality question and answer pair based on this content.
Content: {example.input_text}

Format:
Question: [Your question]
Answer: [Detailed answer]""",
            
            "summarize": f"""Summarize the following mathematical content concisely:
{example.input_text}

Provide a clear summary:""",
            
            "explain": f"""Explain the following mathematical content in simple terms:
{example.input_text}

Explanation:"""
        }
        
        return prompts.get(enhancement_type, prompts["improve"])
    
    def _call_llm(self, prompt: str) -> str:
        """Call LLM API"""
        response = self.client.chat.completions.create(
            model=self.config.model,
            messages=[
                {"role": "system", "content": "You are a helpful math education assistant."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=1000,
            temperature=0.7
        )
        
        return response.choices[0].message.content
