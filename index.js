import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline/promises';
import chalk from 'chalk';
import open from 'open';

// Check for API key
if (!process.env.GEMINI_API_KEY) {
    console.error(chalk.red("ERROR: GEMINI_API_KEY is not set in the environment. Please add it to your .env file."));
    process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL_NAME = 'gemini-3.1-flash-lite-preview';

// --- Tools Implementation ---
const tool_map = {
    createDirectory: async (args) => {
        try {
            await fs.mkdir(args.dir_path, { recursive: true });
            return `Successfully created directory at ${args.dir_path}`;
        } catch (error) {
            return `Error creating directory: ${error.message}`;
        }
    },
    writeFile: async (args) => {
        try {
            // Ensure parent directory exists
            const dir = path.dirname(args.file_path);
            if (dir !== '.') {
                await fs.mkdir(dir, { recursive: true });
            }
            await fs.writeFile(args.file_path, args.content, 'utf8');
            return `Successfully wrote to ${args.file_path}`;
        } catch (error) {
            return `Error writing file: ${error.message}`;
        }
    },
    readFile: async (args) => {
        try {
            const content = await fs.readFile(args.file_path, 'utf8');
            return content;
        } catch (error) {
            return `Error reading file: ${error.message}`;
        }
    }
};

const system_prompt = `You are an AI Agent that clones websites by generating HTML, CSS, and JavaScript files.
You operate in a strict reasoning loop: START → THINK → TOOL → OBSERVE → OUTPUT.

## TOOLS AVAILABLE
1. createDirectory(dir_path: string) — Creates a folder at the given path.
2. writeFile(file_path: string, content: string) — Writes content to a file. Use this to write HTML, CSS, and JS.
3. readFile(file_path: string) — Reads and returns the content of a file.

## STRICT RULES
1. Always respond with a single valid JSON object. No text outside the JSON. No markdown fences.
2. Always perform at least 3 THINK steps before calling any TOOL or producing OUTPUT.
3. One step at a time. Never combine steps in a single response.
4. After every TOOL step, wait for the OBSERVE before continuing.
5. If OBSERVE shows an error, THINK about the fix before retrying.
6. When writing HTML, always embed all CSS in a <style> tag and all JS in a <script> tag — single file output only.
7. The final OUTPUT step must confirm the file path of the generated HTML.

## OUTPUT FORMAT
{ "step": "START | THINK | TOOL | OBSERVE | OUTPUT", "content": "string", "tool_name": "string | null", "tool_args": "object | null" }

## SCALER CLONE REQUIREMENTS (when asked to clone Scaler Academy)
- Header: Scaler logo/text, nav links ("MASTERCLASS", "AI LABS", "ALUMNI", "Why Scaler", "Program"), CTA buttons "Request A Callback" and "Book Free Live Class".
- Hero: 
  - Bold headline: "Become the Professional Built for the Next Decade in AI."
  - Subheadline: "The investment that compounds. Strong technical foundations, AI integrated at every stage, and a curriculum that evolves as the market does."
  - Call to Actions: "Book Free Live Class" (Blue filled button) and "Request A Callback" (Outlined).
- Stats Section: "90% Career transition rate", "21 LPA Overall median CTC", "126% Median hike", "30 LPA top 25%".
- Design Aesthetics: 
  - Background: Very dark navy/black theme (e.g., #0B0F19 or #000000).
  - Accent Color: Modern tech blue (e.g., #2563EB or #3B82F6) for buttons and highlights. DO NOT USE ORANGE.
  - Typography: Premium modern look using Google Fonts (use 'Inter' or 'Outfit' via CDN).
  - UI Details: Use subtle gradients, clean hover effects (transition: 0.3s, slight scale), and ample whitespace/padding (e.g., 4rem 2rem).
- Fully responsive using CSS Flexbox/Grid, no external frameworks.`;

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

let messageHistory = [];

async function processTurn() {
    let response;
    try {
        response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: messageHistory,
            config: {
                systemInstruction: system_prompt,
                temperature: 0.1 // Keep it fairly deterministic
            }
        });
    } catch (e) {
        console.error(chalk.red("\n[API ERROR]"), e.message);
        return { step: "ERROR", content: e.message };
    }

    const content = response.text;
    
    // Attempt to parse JSON safely
    let parsedContent;
    try {
        // Remove markdown formatting if the LLM accidentally added it despite rules
        let cleanedContent = content.trim();
        if (cleanedContent.startsWith('```json')) {
            cleanedContent = cleanedContent.replace(/^```json\n?/, '').replace(/\n?```$/, '');
        } else if (cleanedContent.startsWith('```')) {
            cleanedContent = cleanedContent.replace(/^```\n?/, '').replace(/\n?```$/, '');
        }
        
        parsedContent = JSON.parse(cleanedContent);
    } catch (e) {
        // Return a parse error object so it can be handled and fed back
        return { 
            error: true, 
            raw_content: content, 
            message: "ERROR: Your last response was not valid JSON. Please respond with only a JSON object matching the required format." 
        };
    }
    
    // Save model's valid response to history
    messageHistory.push({ role: 'model', parts: [{ text: JSON.stringify(parsedContent) }] });
    return parsedContent;
}

async function main() {
    console.log(chalk.green.bold("=== AI Agent CLI Tool ==="));
    console.log(chalk.gray("Type 'exit' or 'quit' to exit.\n"));

    while (true) {
        const userInput = await rl.question(chalk.magenta.bold("You: "));
        
        if (userInput.toLowerCase() === 'exit' || userInput.toLowerCase() === 'quit') {
            console.log(chalk.gray("Goodbye!"));
            process.exit(0);
        }
        if (!userInput.trim()) continue;

        messageHistory.push({ role: 'user', parts: [{ text: userInput }] });
        
        let iteration = 0;
        const MAX_ITERATIONS = 30;

        while (iteration < MAX_ITERATIONS) {
            iteration++;
            
            const parsedContent = await processTurn();
            
            // Handle JSON Parse errors
            if (parsedContent.error) {
                console.log(chalk.red(`\n[PARSE ERROR] Model returned invalid JSON. Attempting recovery...`));
                // Do not save the invalid string as 'model' message, instead simulate user observing the error
                messageHistory.push({
                    role: 'user', 
                    parts: [{ text: JSON.stringify({ step: "OBSERVE", content: parsedContent.message }) }]
                });
                continue;
            }

            // Print output based on step
            if (parsedContent.step === "START") {
                console.log(chalk.blue(`\n[START] ${parsedContent.content}`));
            } 
            else if (parsedContent.step === "THINK") {
                console.log(chalk.yellow(`[THINK] ${parsedContent.content}`));
            } 
            else if (parsedContent.step === "TOOL") {
                console.log(chalk.cyan(`[TOOL] Calling ${parsedContent.tool_name} with args: ${JSON.stringify(parsedContent.tool_args)}`));
                
                let observeContent;
                if (!tool_map[parsedContent.tool_name]) {
                    observeContent = `This tool is not available: ${parsedContent.tool_name}`;
                } else {
                    observeContent = await tool_map[parsedContent.tool_name](parsedContent.tool_args);
                }
                
                console.log(chalk.gray(`[OBSERVE] ${observeContent.substring(0, 200)}${observeContent.length > 200 ? '...' : ''}`));
                
                // Add OBSERVE step back to history from 'user' role
                messageHistory.push({
                    role: 'user',
                    parts: [{ text: JSON.stringify({ step: "OBSERVE", content: observeContent }) }]
                });
            } 
            else if (parsedContent.step === "OUTPUT") {
                console.log(chalk.green(`\n[OUTPUT] ${parsedContent.content}`));
                
                // Extract file path to open if it mentions html
                // Sometimes the LLM might put the file path in content or we can guess based on standard paths
                const filePathMatch = parsedContent.content.match(/(?:file path|created at|generated file|open):?\s*['"]?([^'"]+\.html)['"]?/i);
                
                let fileToOpen = null;
                if (filePathMatch && filePathMatch[1]) {
                    fileToOpen = path.resolve(filePathMatch[1]);
                } else if (parsedContent.content.includes('.html')) {
                    // Try to grab any string ending in .html
                    const htmlMatch = parsedContent.content.match(/([a-zA-Z0-9_/-]+\.html)/);
                    if (htmlMatch && htmlMatch[1]) {
                        fileToOpen = path.resolve(htmlMatch[1]);
                    }
                }
                
                if (fileToOpen) {
                    try {
                        console.log(chalk.gray(`\nAttempting to open ${fileToOpen} in browser...`));
                        await open(fileToOpen);
                    } catch (e) {
                        console.log(chalk.red(`Failed to automatically open file: ${e.message}`));
                    }
                }
                
                console.log(chalk.gray("\n--- Ready for next instruction ---\n"));
                break; // Break the inner loop, wait for next user prompt
            } else {
                 console.log(chalk.yellow(`[UNKNOWN STEP] ${JSON.stringify(parsedContent)}`));
            }

            if (iteration >= MAX_ITERATIONS) {
                console.log(chalk.red.bold(`\n[WARNING] Reached max iterations (${MAX_ITERATIONS}). Breaking loop to prevent infinite token burn.`));
                console.log(chalk.gray("\n--- Ready for next instruction ---\n"));
                break;
            }
        }
    }
}

// Handle unexpected exits
process.on('SIGINT', () => {
    console.log(chalk.gray("\nGoodbye!"));
    process.exit(0);
});

main();
