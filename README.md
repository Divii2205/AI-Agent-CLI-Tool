# AI Agent CLI Tool

A conversational CLI tool powered by the Google Gemini API that acts as an AI agent. It can read natural language instructions and autonomously clone websites (such as the Scaler Academy landing page) by reasoning through the steps, calling tools to create files and directories, and finally launching the created files in your browser.

## Features
- **Conversational CLI**: Persistent chat history across a session.
- **Strict JSON-based Reasoning Loop**: Enforces `START → THINK → TOOL → OBSERVE → OUTPUT`.
- **Robust Error Recovery**: Automatically catches malformed JSON output from the LLM and feeds it back as an observation, allowing the model to self-correct.
- **File System Tools**: Safe cross-platform file I/O operations (`createDirectory`, `writeFile`, `readFile`).
- **Auto-open**: After generating the HTML file, automatically launches it in your default web browser.

## Prerequisites
- **Node.js**: v18+ recommended.
- **Gemini API Key**: You need an active API key for Google Gemini (`gemini-3.1-flash-lite-preview`). Get one from [Google AI Studio](https://aistudio.google.com/).

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure your API Key:**
   Create a `.env` file in the root of the project (or modify the existing one) and add your API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

## Running the Agent

Start the CLI tool with:
```bash
npm start
```

### Example Usage
Once the CLI starts, try the following prompt to clone the Scaler Academy website:

> "Clone the Scaler Academy website. Create a folder named `scaler_clone` and inside it, create `index.html` containing the HTML, CSS, and JS. It should have a Header, Hero Section, and Footer that visually resemble scaler.com."

The agent will begin its reasoning loop, displaying `[THINK]`, `[TOOL]`, and `[OBSERVE]` steps in the terminal. When it completes, it will output a final message and automatically open the generated webpage in your browser.

### Demo Video YouTube Link
https://youtu.be/sYFLoFAs1eE