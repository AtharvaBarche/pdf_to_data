"""
Web server for pdf2dataset (FastAPI)
"""
import os
import json
import tempfile
import zipfile
from pathlib import Path
from typing import List, Optional
from io import BytesIO

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .config import (
    ExtractionConfig, ChunkingConfig, DatasetConfig, 
    LLMConfig, DATASET_TYPES, EXPORT_FORMATS
)
from .extractor import extract_pdf
from .block_detector import detect_blocks, Block, BlockType
from .chunker import chunk_blocks
from .dataset_generator import DatasetManager
from .llm_enhancer import LLMEnhancer
from .utils import ensure_dir

app = FastAPI(
    title="MathBook → Dataset",
    description="Convert PDF books into fine-tuning datasets",
    version="1.0.0"
)

# In-memory storage for session data
sessions = {}

class ExtractionResponse(BaseModel):
    session_id: str
    title: Optional[str]
    total_pages: int
    block_count: int
    block_types: dict
    warnings: List[str]

class BlockInfo(BaseModel):
    id: str
    type: str
    title: Optional[str]
    text_preview: str
    page_start: int
    page_end: int
    included: bool = True

class GenerateRequest(BaseModel):
    session_id: str
    types: List[str]
    format: str
    enable_llm: bool = False
    excluded_blocks: List[str] = []

class GenerateResponse(BaseModel):
    total_examples: int
    train_count: int
    valid_count: int
    preview: List[dict]

# HTML template for simple web UI
HTML_TEMPLATE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MathBook → Dataset</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-100 min-h-screen">
    <div class="container mx-auto px-4 py-8 max-w-4xl">
        <h1 class="text-3xl font-bold text-center mb-2">📚 MathBook → Dataset</h1>
        <p class="text-center text-gray-600 mb-8">Convert PDF books into fine-tuning datasets</p>
        
        <!-- Step 1: Upload -->
        <div id="step1" class="bg-white rounded-lg shadow p-6 mb-6">
            <h2 class="text-xl font-semibold mb-4">Step 1: Upload PDF</h2>
            <form id="uploadForm" class="space-y-4">
                <div class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                    <input type="file" id="pdfFile" accept=".pdf" class="hidden">
                    <label for="pdfFile" class="cursor-pointer">
                        <div class="text-gray-500">
                            <svg class="mx-auto h-12 w-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                            </svg>
                            <p>Click to upload or drag and drop</p>
                            <p class="text-sm">PDF files only</p>
                        </div>
                    </label>
                </div>
                <div class="flex items-center space-x-2">
                    <input type="checkbox" id="enableOcr" class="rounded">
                    <label for="enableOcr">Enable OCR for scanned pages</label>
                </div>
                <button type="submit" class="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                    Extract Text
                </button>
            </form>
            <div id="uploadProgress" class="hidden mt-4">
                <div class="animate-pulse text-center text-gray-600">Processing...</div>
            </div>
        </div>
        
        <!-- Step 2: Review Blocks -->
        <div id="step2" class="bg-white rounded-lg shadow p-6 mb-6 hidden">
            <h2 class="text-xl font-semibold mb-4">Step 2: Review Detected Blocks</h2>
            <div id="blockStats" class="mb-4 p-4 bg-gray-50 rounded"></div>
            <div id="blockList" class="max-h-96 overflow-y-auto space-y-2"></div>
            <button id="nextStep2" class="w-full mt-4 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                Continue to Generation
            </button>
        </div>
        
        <!-- Step 3: Generate -->
        <div id="step3" class="bg-white rounded-lg shadow p-6 mb-6 hidden">
            <h2 class="text-xl font-semibold mb-4">Step 3: Generate Dataset</h2>
            <div class="space-y-4">
                <div>
                    <label class="block font-medium mb-2">Dataset Types:</label>
                    <div id="typeCheckboxes" class="grid grid-cols-2 gap-2"></div>
                </div>
                <div>
                    <label class="block font-medium mb-2">Export Format:</label>
                    <select id="exportFormat" class="w-full border rounded p-2">
                        <option value="openai_chat">OpenAI Chat JSONL</option>
                        <option value="openai_classic">OpenAI Classic JSONL</option>
                        <option value="huggingface">HuggingFace Format</option>
                        <option value="llama_alpaca">LLaMA/Alpaca Format</option>
                    </select>
                </div>
                <div class="flex items-center space-x-2">
                    <input type="checkbox" id="enableLlm" class="rounded">
                    <label for="enableLlm">Enable LLM Enhancement (requires API key)</label>
                </div>
                <button id="generateBtn" class="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700">
                    Generate Dataset
                </button>
            </div>
            <div id="generateProgress" class="hidden mt-4">
                <div class="animate-pulse text-center text-gray-600">Generating...</div>
            </div>
        </div>
        
        <!-- Step 4: Results -->
        <div id="step4" class="bg-white rounded-lg shadow p-6 hidden">
            <h2 class="text-xl font-semibold mb-4">Step 4: Results</h2>
            <div id="resultStats" class="mb-4 p-4 bg-green-50 rounded"></div>
            <h3 class="font-medium mb-2">Preview:</h3>
            <div id="previewList" class="max-h-96 overflow-y-auto space-y-2 mb-4"></div>
            <button id="downloadBtn" class="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
                Download ZIP
            </button>
        </div>
        
        <!-- Legal Notice -->
        <div class="text-center text-sm text-gray-500 mt-8">
            ⚠️ Only use books you own, public domain texts, or texts you have permission to use.
        </div>
    </div>
    
    <script>
        let sessionId = null;
        let blocks = [];
        
        // Dataset types
        const datasetTypes = ['problem_solution', 'exercise_hints', 'chapter_summary', 
            'theorem_proof', 'formula_explanation', 'mcq', 'conversational_qa', 'style_imitation'];
        
        // Initialize type checkboxes
        const typeContainer = document.getElementById('typeCheckboxes');
        datasetTypes.forEach(type => {
            const div = document.createElement('div');
            div.innerHTML = `
                <label class="flex items-center space-x-2">
                    <input type="checkbox" value="${type}" class="type-checkbox rounded" 
                        ${['problem_solution', 'chapter_summary'].includes(type) ? 'checked' : ''}>
                    <span>${type.replace(/_/g, ' ')}</span>
                </label>`;
            typeContainer.appendChild(div);
        });
        
        // File upload
        document.getElementById('uploadForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('pdfFile').files[0];
            if (!file) return alert('Please select a PDF file');
            
            document.getElementById('uploadProgress').classList.remove('hidden');
            
            const formData = new FormData();
            formData.append('file', file);
            formData.append('enable_ocr', document.getElementById('enableOcr').checked);
            
            try {
                const res = await fetch('/api/extract', { method: 'POST', body: formData });
                const data = await res.json();
                
                sessionId = data.session_id;
                
                // Show stats
                document.getElementById('blockStats').innerHTML = `
                    <p><strong>Title:</strong> ${data.title || 'Unknown'}</p>
                    <p><strong>Pages:</strong> ${data.total_pages}</p>
                    <p><strong>Blocks:</strong> ${data.block_count}</p>
                    <p><strong>Types:</strong> ${Object.entries(data.block_types).map(([k,v]) => k+':'+v).join(', ')}</p>
                `;
                
                // Load blocks
                const blocksRes = await fetch(`/api/blocks/${sessionId}`);
                blocks = await blocksRes.json();
                
                const blockList = document.getElementById('blockList');
                blockList.innerHTML = blocks.map(b => `
                    <div class="p-3 border rounded flex items-start space-x-2">
                        <input type="checkbox" class="block-checkbox mt-1" data-id="${b.id}" ${b.included ? 'checked' : ''}>
                        <div class="flex-1">
                            <span class="text-xs bg-gray-200 px-2 py-1 rounded">${b.type}</span>
                            ${b.title ? `<span class="font-medium ml-2">${b.title}</span>` : ''}
                            <p class="text-sm text-gray-600 mt-1">${b.text_preview}</p>
                            <p class="text-xs text-gray-400">Pages ${b.page_start}-${b.page_end}</p>
                        </div>
                    </div>
                `).join('');
                
                document.getElementById('step2').classList.remove('hidden');
                document.getElementById('uploadProgress').classList.add('hidden');
            } catch (err) {
                alert('Error: ' + err.message);
                document.getElementById('uploadProgress').classList.add('hidden');
            }
        });
        
        // Step 2 -> Step 3
        document.getElementById('nextStep2').addEventListener('click', () => {
            document.getElementById('step3').classList.remove('hidden');
        });
        
        // Generate
        document.getElementById('generateBtn').addEventListener('click', async () => {
            const types = [...document.querySelectorAll('.type-checkbox:checked')].map(c => c.value);
            const format = document.getElementById('exportFormat').value;
            const enableLlm = document.getElementById('enableLlm').checked;
            const excluded = [...document.querySelectorAll('.block-checkbox:not(:checked)')].map(c => c.dataset.id);
            
            if (types.length === 0) return alert('Select at least one dataset type');
            
            document.getElementById('generateProgress').classList.remove('hidden');
            
            try {
                const res = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ session_id: sessionId, types, format, enable_llm: enableLlm, excluded_blocks: excluded })
                });
                const data = await res.json();
                
                document.getElementById('resultStats').innerHTML = `
                    <p>✅ <strong>${data.total_examples}</strong> examples generated</p>
                    <p>Train: ${data.train_count} | Valid: ${data.valid_count}</p>
                `;
                
                document.getElementById('previewList').innerHTML = data.preview.map(p => `
                    <div class="p-3 border rounded text-sm">
                        <span class="bg-blue-100 px-2 py-1 rounded text-xs">${p.type}</span>
                        <p class="mt-1"><strong>Input:</strong> ${p.input.substring(0, 150)}...</p>
                        <p><strong>Output:</strong> ${p.output.substring(0, 150)}...</p>
                    </div>
                `).join('');
                
                document.getElementById('step4').classList.remove('hidden');
                document.getElementById('generateProgress').classList.add('hidden');
            } catch (err) {
                alert('Error: ' + err.message);
                document.getElementById('generateProgress').classList.add('hidden');
            }
        });
        
        // Download
        document.getElementById('downloadBtn').addEventListener('click', () => {
            window.location.href = `/api/download/${sessionId}`;
        });
    </script>
</body>
</html>
"""

@app.get("/", response_class=HTMLResponse)
async def home():
    """Serve the web UI"""
    return HTML_TEMPLATE

@app.post("/api/extract", response_model=ExtractionResponse)
async def extract(
    file: UploadFile = File(...),
    enable_ocr: bool = Form(False)
):
    """Extract text from uploaded PDF"""
    if not file.filename.endswith('.pdf'):
        raise HTTPException(400, "Only PDF files are supported")
    
    # Save uploaded file
    with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        # Extract
        config = ExtractionConfig(enable_ocr=enable_ocr)
        doc = extract_pdf(tmp_path, config)
        blocks = detect_blocks(doc)
        
        # Store in session
        import uuid
        session_id = str(uuid.uuid4())[:8]
        sessions[session_id] = {
            'doc': doc,
            'blocks': blocks,
            'tmp_path': tmp_path
        }
        
        # Count block types
        block_types = {}
        for b in blocks:
            t = b.type.value
            block_types[t] = block_types.get(t, 0) + 1
        
        return ExtractionResponse(
            session_id=session_id,
            title=doc.title,
            total_pages=doc.total_pages,
            block_count=len(blocks),
            block_types=block_types,
            warnings=doc.warnings
        )
    except Exception as e:
        os.unlink(tmp_path)
        raise HTTPException(500, str(e))

@app.get("/api/blocks/{session_id}", response_model=List[BlockInfo])
async def get_blocks(session_id: str):
    """Get detected blocks for a session"""
    if session_id not in sessions:
        raise HTTPException(404, "Session not found")
    
    blocks = sessions[session_id]['blocks']
    
    return [
        BlockInfo(
            id=b.id,
            type=b.type.value,
            title=b.title,
            text_preview=b.text[:200] + "..." if len(b.text) > 200 else b.text,
            page_start=b.page_start,
            page_end=b.page_end
        )
        for b in blocks
    ]

@app.post("/api/generate", response_model=GenerateResponse)
async def generate(request: GenerateRequest):
    """Generate dataset from extracted content"""
    if request.session_id not in sessions:
        raise HTTPException(404, "Session not found")
    
    session = sessions[request.session_id]
    blocks = session['blocks']
    
    # Filter excluded blocks
    if request.excluded_blocks:
        blocks = [b for b in blocks if b.id not in request.excluded_blocks]
    
    # Validate types
    invalid = [t for t in request.types if t not in DATASET_TYPES]
    if invalid:
        raise HTTPException(400, f"Invalid types: {invalid}")
    
    if request.format not in EXPORT_FORMATS:
        raise HTTPException(400, f"Invalid format: {request.format}")
    
    # Generate
    chunks = chunk_blocks(blocks)
    manager = DatasetManager()
    examples = manager.generate(blocks, chunks, request.types)
    
    # LLM enhancement
    if request.enable_llm:
        enhancer = LLMEnhancer(LLMConfig(enabled=True))
        enhancer.enhance(examples[:10])
    
    # Save to temp directory
    output_dir = tempfile.mkdtemp()
    meta = manager.save_all(output_dir, request.format, session['doc'].source_path, request.enable_llm)
    
    session['output_dir'] = output_dir
    session['examples'] = examples
    
    return GenerateResponse(
        total_examples=meta['total_examples'],
        train_count=meta['train_count'],
        valid_count=meta['valid_count'],
        preview=[
            {
                'type': ex.type,
                'input': ex.input_text,
                'output': ex.output_text
            }
            for ex in examples[:5]
        ]
    )

@app.get("/api/download/{session_id}")
async def download(session_id: str):
    """Download generated dataset as ZIP"""
    if session_id not in sessions:
        raise HTTPException(404, "Session not found")
    
    session = sessions[session_id]
    if 'output_dir' not in session:
        raise HTTPException(400, "No dataset generated yet")
    
    # Create ZIP
    zip_buffer = BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        output_path = Path(session['output_dir'])
        for file in output_path.rglob('*'):
            if file.is_file():
                arcname = file.relative_to(output_path)
                zf.write(file, arcname)
    
    zip_buffer.seek(0)
    
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=dataset.zip"}
    )

def run_server(host: str = "0.0.0.0", port: int = 8000):
    """Run the web server"""
    import uvicorn
    uvicorn.run(app, host=host, port=port)

if __name__ == "__main__":
    run_server()
