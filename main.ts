import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { StructuredTool, tool } from "@langchain/core/tools";
import { MinesweeperGame } from "./minesweeper.ts";
import { MessagesZodMeta, StateGraph } from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";
import * as z from "zod";

import { END, START } from "@langchain/langgraph";
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from "@langchain/core/messages";
import { RunnableConfig } from "@langchain/core/runnables";

if (!Deno.env.get("GOOGLE_GENAI_API_KEY")) {
  throw new Error("GOOGLE_GENAI_API_KEY environment variable is not set.");
}

const MODEL_CONFIG = {
  recursionLimit: 100,
} as RunnableConfig;

const model = new ChatGoogleGenerativeAI({
  model: "gemini-2.5-flash",
  apiKey: Deno.env.get("GOOGLE_GENAI_API_KEY") ?? "",
});

const MessagesState = z.object({
  messages: z
    .array(z.custom<BaseMessage>())
    .register(registry, MessagesZodMeta as unknown as any),
});

//#region Tools
const game = new MinesweeperGame("http://127.0.0.1:9091/api");

const revealCell = tool(
  async ({ row, column }: { row: number; column: number }) =>
    await game.revealCell(row, column),
  {
    name: "reveal_cell",
    description:
      "Reveals the cell at the specified row and column. Use this to uncover a cell in the Minesweeper game. The row and column are zero-indexed.",
    schema: z.object({
      row: z.number().describe("The zero-indexed row of the cell to reveal."),
      column: z.number().describe(
        "The zero-indexed column of the cell to reveal.",
      ),
    }),
  },
);

const flagCell = tool(
  async ({ row, column }: { row: number; column: number }) =>
    await game.flagCell(row, column),
  {
    name: "flag_cell",
    description:
      "Flags the cell at the specified row and column. Use this to mark a cell as containing a mine in the Minesweeper game. The row and column are zero-indexed.",
    schema: z.object({
      row: z.number().describe("The zero-indexed row of the cell to flag."),
      column: z.number().describe(
        "The zero-indexed column of the cell to flag.",
      ),
    }),
  },
);

const getBoardState = tool(
  async () => await game.fetchBoardState(),
  {
    name: "get_board_state",
    description:
      "Retrieves the current state of the Minesweeper board. Use this to see the current layout of revealed cells, flagged cells, and hidden cells.",
    schema: z.object({}),
  },
);

const toolsByName = {
  [revealCell.name]: revealCell,
  [flagCell.name]: flagCell,
  [getBoardState.name]: getBoardState,
};
const tools = Object.values(toolsByName);
const modelWithTools = model.bindTools(tools);
//#endregion

//#region State Graph Nodes
async function llmCall(
  state: z.infer<typeof MessagesState>,
  config: RunnableConfig,
) {
  console.log(`--- LLM Call #${config.metadata?.langgraph_step} ---`);
  return {
    messages: await modelWithTools.invoke([
      new SystemMessage(
        `You are playing a game of Minesweeper. Use the provided tools to interact with the game board.
        After each action, you will be provided with a 2d array representation of the board.
        The board uses the following notation:
        - "H" for hidden cells
        - "F" for flagged cells
        - Numbers (0-8) for revealed cells indicating the count of adjacent mines.
        
        The game is considered over when all non-mine cells are revealed or flagged correctly.
        The game is also over if a mine is revealed.
        
        Tips:
        - Safe Reveal Rule: If a number $N$ is revealed, and you have already flagged exactly $N$ adjacent cells, then all remaining unrevealed ("H") adjacent cells MUST BE SAFE and should be revealed.
        - Flag Rule: If a number $N$ is revealed, and the total number of adjacent unrevealed ("H") and unflagged cells is exactly $N$, then all those unrevealed cells MUST BE MINES and should be flagged.
        - Starting Move: Your first action should always be to reveal cell (0, 0), as it is guaranteed to be safe until you have more information.
        - Corners and Edges: Pay special attention to corner and edge cells, as they have fewer adjacent cells which can simplify decision-making.
        - If you don't have enough information to make a good guess, pick another part of the board to explore.
        - Always flag cells that are certain to contain mins before revealing new cells.
        
        Make your decisions based on the current board state and aim to solve the game efficiently.
        Do not use the tools unnecessarily; only use them when you need to interact with the game board.`,
      ),
      ...state.messages,
    ], config),
  };
}

async function toolNode(
  state: z.infer<typeof MessagesState>,
  config: RunnableConfig,
) {
  const lastMessage = state.messages.at(-1);

  if (lastMessage == null || !AIMessage.isInstance(lastMessage)) {
    return { messages: [] };
  }

  const result: ToolMessage[] = [];
  for (const toolCall of lastMessage.tool_calls ?? []) {
    const tool = toolsByName[toolCall.name] as StructuredTool;
    const observation = await tool.invoke(toolCall, config);
    const observationString = JSON.stringify(observation);
    result.push(
      new ToolMessage({
        content: observationString,
        tool_call_id: toolCall.id ?? "",
        name: toolCall.name,
      }),
    );
  }

  return { messages: result };
}

function shouldContinue(state: z.infer<typeof MessagesState>) {
  const lastMessage = state.messages.at(-1);
  if (lastMessage == null || !(lastMessage instanceof AIMessage)) {
    return END;
  }

  if (game.isOver()) {
    return END;
  }

  if (lastMessage.tool_calls?.length) {
    return "toolNode";
  }

  return END;
}
//#endregion

const agent = new StateGraph(MessagesState)
  .addNode("llmCall", llmCall)
  .addNode("toolNode", toolNode)
  .addEdge(START, "llmCall")
  .addConditionalEdges("llmCall", shouldContinue, ["toolNode", END])
  .addEdge("toolNode", "llmCall")
  .compile();

await game.createNewGame("easy");
const result = await agent.invoke({
  messages: [new HumanMessage("Please help me solve the Minesweeper game.")],
}, MODEL_CONFIG);

for (const message of result.messages) {
  console.log(`[${message.type}]: ${message.text}`);
}
