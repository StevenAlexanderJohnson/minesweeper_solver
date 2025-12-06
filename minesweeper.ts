type CellState = {state: "Flagged" | "Hidden" | { Revealed: number }};
type SimplifiedBoardState = (number | "F" | "H")[][];
export type GameDifficultyOptions = "easy" | "medium" | "hard";
export type GameDifficultyResponse = "Easy" | "Medium" | "Hard";

export class MinesweeperGame {
  private url: string;
  board: CellState[][] = [];
  difficulty: GameDifficultyResponse = "Easy";
  // This is reported in milliseconds
  time_elapsed: number = 0;
  game_state: "Lost" | "Won" | "Ongoing" = "Ongoing";

  constructor(url: string) {
    this.url = url;
  }

  async fetchBoardState(): Promise<SimplifiedBoardState> {
    const response = await fetch(`${this.url}/get_game_state`);
    if (!response.ok) {
      throw new Error("Failed to fetch game state");
    }
    const data = await response.json();
    this.difficulty = data.difficulty;
    // The api will return null if the game has not concluded yet
    this.time_elapsed = data.time_elapsed || 0;
    this.game_state = data.game_state;
    this.board = data.cells;

    return this.getSimplifiedBoard();
  }

  async createNewGame(
    difficulty: GameDifficultyOptions,
  ): Promise<SimplifiedBoardState> {
    const response = await fetch(`${this.url}/new_game`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ difficulty }),
    });
    if (!response.ok) {
      throw new Error(`Failed to create new game: ${response.statusText}`);
    }
    const data = await response.json();
    this.time_elapsed = 0;
    this.game_state = data.game_state;
    this.board = data.cells;

    return this.getSimplifiedBoard();
  }

  async flagCell(x: number, y: number): Promise<SimplifiedBoardState> {
    const response = await fetch(`${this.url}/flag_cell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row: x, col: y }),
    });
    if (!response.ok) {
      throw new Error("Failed to flag cell");
    }
    const data = await response.json();
    this.board = data.cells;

    return this.getSimplifiedBoard();
  }

  async revealCell(x: number, y: number): Promise<SimplifiedBoardState> {
    const response = await fetch(`${this.url}/reveal_cell`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row: x, col: y }),
    });
    if (!response.ok) {
      throw new Error("Failed to reveal cell");
    }
    const data = await response.json();
    this.board = data.cells;
    this.game_state = data.game_state;
    if (data.time_elapsed) {
      this.time_elapsed = data.time_elapsed;
    }

    return this.getSimplifiedBoard();
  }

  private getSimplifiedBoard(): (number | "F" | "H")[][] {
    const output = this.board.map((row) =>
      row.map((cell) => {
        if (cell.state === "Flagged") return "F";
        if (cell.state === "Hidden") return "H";
        return cell.state.Revealed;
      })
    );
    return output;
  }

  isOver(): boolean {
    return this.game_state !== "Ongoing";
  }
}
