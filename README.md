# Minesweeper Solver Agent

This project was create to practice building with agentic AI using Large Language Models (LLMs) and [LangGraph](https://github.com/langchain-ai/langgraph). The agent interacts with another one of my projects, a Minesweeper desktop game that can be interracted with a local API, in order solving the board programmatically.

## Purpose

The main goal of this project is to learn and experiment with agentic AI architectures, leveraging LLMs and LangGraph for tool use, reasoning, and decision-making in a real game environment.

## How It Works

- The agent communicates with a Minesweeper game running locally, which exposes an HTTP API.
- It uses LangGraph to manage state and tool invocation, allowing the LLM to:
	- Reveal cells
	- Flag cells
	- Fetch the current board state
- The agent applies Minesweeper logic and strategies to efficiently solve the board.

## Prerequisites

- [Deno](https://deno.com/)
- The Minesweeper desktop game built from source or downloaded from the release. Launching will start its API at `http://127.0.0.1:9091/api`.
- A Google Generative AI API key (Gemini)

## Setup

1. Clone this repository.
2. Copy `.env.example` to `.env` and add your Google Generative AI API key.
3. Start your Minesweeper desktop game and ensure its API is running.
4. Run the agent:

```sh
deno task dev
```

## Project Structure

- [`main.ts`](main.ts): Entry point, defines the agent and its interaction logic.
- [`minesweeper.ts`](minesweeper.ts): API wrapper for the Minesweeper game.
- [`deno.json`](deno.json): Deno configuration and dependencies.
- `.env`: Stores your API key (not committed).
- `.env.example`: Example environment file.

> **IMPORTANT**: if you fork this project and want to commit to it, do not include your API key within the .env.example file.
You should create a copy of the .env.example file and rename it .env before adding your key to the new .env file.

## Learning Outcomes

- How to use LangGraph for agentic workflows.
- Integrating LLMs with external tools and APIs.
- Building reasoning agents that interact with real-world environments.

## Credits

- [LangGraph](https://github.com/langchain-ai/langgraph)
- [LangChain](https://github.com/langchain-ai/langchain)
- Google Generative AI (Gemini)
- Minesweeper desktop game and API (created separately)

---

*This project is for educational purposes and experimentation with agentic AI.*
