export function generateOpenAIFineTuneScript(datasetPath: string): string {
  return `#!/usr/bin/env python3
"""
OpenAI Fine-tuning Script
Generated for Data Alchemy Dataset
"""

import json
import openai
import sys
from pathlib import Path

def validate_dataset(file_path):
    """Validate dataset format"""
    with open(file_path, 'r') as f:
        lines = f.readlines()
    
    errors = []
    for i, line in enumerate(lines, 1):
        try:
            data = json.loads(line)
            if "messages" not in data:
                errors.append(f"Line {i}: Missing 'messages' field")
        except json.JSONDecodeError as e:
            errors.append(f"Line {i}: Invalid JSON - {str(e)}")
    
    return errors

def upload_and_finetune(file_path, model="gpt-3.5-turbo"):
    """Upload dataset and start fine-tuning"""
    
    errors = validate_dataset(file_path)
    if errors:
        print("Validation errors found:")
        for error in errors:
            print(f"  - {error}")
        return
    
    print(f"Uploading {file_path}...")
    with open(file_path, "rb") as f:
        response = openai.File.create(file=f, purpose="fine-tune")
    
    file_id = response["id"]
    print(f"File uploaded: {file_id}")
    
    print(f"Starting fine-tuning job on {model}...")
    ft_response = openai.FineTuningJob.create(
        training_file=file_id,
        model=model
    )
    
    print(f"Fine-tuning job created: {ft_response['id']}")
    print(f"Status: {ft_response['status']}")
    print("\\nMonitor progress with: openai api fine_tuning.jobs.retrieve -i <job_id>")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(f"Usage: {sys.argv[0]} <dataset_file> [model]")
        sys.exit(1)
    
    dataset_file = sys.argv[1]
    model = sys.argv[2] if len(sys.argv) > 2 else "gpt-3.5-turbo"
    
    if not Path(dataset_file).exists():
        print(f"Error: File {dataset_file} not found")
        sys.exit(1)
    
    upload_and_finetune(dataset_file, model)
`
}

export function generateLLaMAFineTuneScript(datasetPath: string): string {
  return `#!/usr/bin/env python3
"""
LLaMA/Mistral Fine-tuning Script using Hugging Face Transformers
Generated for Data Alchemy Dataset
"""

import json
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, TrainingArguments, Trainer
from datasets import load_dataset
import sys
from pathlib import Path

def prepare_dataset(file_path):
    """Load and prepare dataset from JSONL"""
    data = []
    with open(file_path, 'r') as f:
        for line in f:
            if line.strip():
                data.append(json.loads(line))
    return data

def create_prompt(item):
    """Format item as prompt-completion pair"""
    instruction = item.get('instruction', '')
    output = item.get('output', '')
    return f"### Instruction:\\n{instruction}\\n\\n### Response:\\n{output}"

def train_model(dataset_file, model_name="meta-llama/Llama-2-7b-hf", output_dir="./llama_finetuned"):
    """Fine-tune LLaMA model"""
    
    if not Path(dataset_file).exists():
        print(f"Error: File {dataset_file} not found")
        return
    
    print("Loading dataset...")
    data = prepare_dataset(dataset_file)
    
    print(f"Loading model {model_name}...")
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    model = AutoModelForCausalLM.from_pretrained(
        model_name,
        torch_dtype=torch.float16,
        device_map="auto"
    )
    
    print("Tokenizing data...")
    def tokenize_function(examples):
        texts = [create_prompt(item) for item in examples['data']]
        tokenizer.pad_token = tokenizer.eos_token
        tokenized = tokenizer(texts, padding="max_length", truncation=True, max_length=512)
        return tokenized
    
    dataset = load_dataset('json', data_files=dataset_file)
    tokenized_dataset = dataset.map(tokenize_function, batched=True)
    
    training_args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=3,
        per_device_train_batch_size=4,
        save_steps=10,
        save_total_limit=2,
        logging_steps=1,
    )
    
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized_dataset["train"],
    )
    
    print("Starting training...")
    trainer.train()
    print(f"Training complete! Model saved to {output_dir}")

if __name__ == "__main__":
    dataset_file = sys.argv[1] if len(sys.argv) > 1 else "dataset.jsonl"
    model = sys.argv[2] if len(sys.argv) > 2 else "meta-llama/Llama-2-7b-hf"
    
    train_model(dataset_file, model)
`
}

export function generateHuggingFaceScript(datasetPath: string): string {
  return `#!/usr/bin/env python3
"""
Hugging Face Transformers Fine-tuning Script
Generated for Data Alchemy Dataset
"""

from datasets import load_dataset
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM, Seq2SeqTrainingArguments, Seq2SeqTrainer
import sys

def finetune_hf_model(dataset_file, model_name="t5-base"):
    """Fine-tune a Hugging Face model"""
    
    print(f"Loading dataset from {dataset_file}...")
    dataset = load_dataset('json', data_files={'train': dataset_file})
    
    print(f"Loading tokenizer and model: {model_name}...")
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    model = AutoModelForSeq2SeqLM.from_pretrained(model_name)
    
    def preprocess_function(examples):
        inputs = [ex for ex in examples['instruction']]
        targets = [ex for ex in examples['output']]
        model_inputs = tokenizer(inputs, max_length=512, truncation=True)
        
        with tokenizer.as_target_tokenizer():
            labels = tokenizer(targets, max_length=512, truncation=True)
        
        model_inputs["labels"] = labels["input_ids"]
        return model_inputs
    
    dataset = dataset.map(preprocess_function, batched=True)
    
    training_args = Seq2SeqTrainingArguments(
        output_dir="./hf_model",
        num_train_epochs=3,
        per_device_train_batch_size=8,
        save_steps=500,
        save_total_limit=2,
        logging_steps=100,
        predict_with_generate=True,
    )
    
    trainer = Seq2SeqTrainer(
        model=model,
        args=training_args,
        train_dataset=dataset["train"],
        tokenizer=tokenizer,
    )
    
    print("Starting fine-tuning...")
    trainer.train()
    print("Training complete!")

if __name__ == "__main__":
    dataset_file = sys.argv[1] if len(sys.argv) > 1 else "dataset.jsonl"
    model = sys.argv[2] if len(sys.argv) > 2 else "t5-base"
    
    finetune_hf_model(dataset_file, model)
`
}
