
import { PieceShape, Piece } from '../types';
import { GRID_ROWS, GRID_COLS } from '../constants';

export const rotateMatrix = (matrix: PieceShape): PieceShape => {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const newMatrix: PieceShape = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      newMatrix[c][rows - 1 - r] = matrix[r][c];
    }
  }
  return newMatrix;
};

export const flipMatrix = (matrix: PieceShape): PieceShape => {
  return matrix.map(row => [...row].reverse());
};

export const encodeLevel = (blockers: {r: number, c: number}[]) => {
  return blockers.map(b => (b.r * GRID_COLS + b.c).toString(36)).join('-');
};

export const decodeLevel = (code: string) => {
  try {
    const parts = code.split('-');
    if (parts.length !== 4) return null;
    return parts.map(p => {
      const pos = parseInt(p, 36);
      if (isNaN(pos)) throw new Error();
      return { r: Math.floor(pos / GRID_COLS), c: pos % GRID_COLS };
    });
  } catch {
    return null;
  }
};

export const checkIslands = (currentGrid: number[][]): boolean => {
  const visited = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
  for (let i = 0; i < GRID_ROWS; i++) {
    for (let j = 0; j < GRID_COLS; j++) {
      if (currentGrid[i][j] === 0 && !visited[i][j]) {
        let size = 0;
        const stack = [[i, j]];
        visited[i][j] = true;
        while (stack.length > 0) {
          const [r, c] = stack.pop()!;
          size++;
          const neighbors = [[r+1, c], [r-1, c], [r, c+1], [r, c-1]];
          for (const [nr, nc] of neighbors) {
            if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS && currentGrid[nr][nc] === 0 && !visited[nr][nc]) {
              visited[nr][nc] = true;
              stack.push([nr, nc]);
            }
          }
        }
        if (size === 1 || size === 3) return false;
      }
    }
  }
  return true;
};

export const canSolve = (blockers: {r: number, c: number}[], pieces: Piece[]): boolean => {
  const totalPieceSize = pieces.reduce((acc, p) => acc + p.shape.flat().filter(x => x === 1).length, 0);
  if (totalPieceSize !== (GRID_ROWS * GRID_COLS - blockers.length)) return false;

  const grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(0));
  blockers.forEach(b => {
    if (b.r >= 0 && b.r < GRID_ROWS && b.c >= 0 && b.c < GRID_COLS) {
      grid[b.r][b.c] = -1;
    }
  });

  const getUniqueRotations = (shape: number[][]) => {
    const rots = [shape];
    let curr = shape;
    for (let i = 0; i < 3; i++) {
      curr = rotateMatrix(curr);
      rots.push(curr);
    }
    const flips = rots.map(r => flipMatrix(r));
    const all = [...rots, ...flips];
    const unique: string[] = [];
    const result: number[][][] = [];
    all.forEach(s => {
      const str = JSON.stringify(s);
      if (!unique.includes(str)) {
        unique.push(str);
        result.push(s);
      }
    });
    return result;
  };

  const pieceRotations = pieces.map(p => getUniqueRotations(p.shape));

  let iterations = 0;
  const MAX_ITERATIONS = 100000;

  const solve = (usedMask: number): boolean => {
    iterations++;
    if (iterations > MAX_ITERATIONS) return false;

    if (iterations % 1000 === 0) {
      if (!checkIslands(grid)) return false;
    }

    let r = -1, c = -1;
    for (let i = 0; i < GRID_ROWS; i++) {
      for (let j = 0; j < GRID_COLS; j++) {
        if (grid[i][j] === 0) {
          r = i; c = j;
          break;
        }
      }
      if (r !== -1) break;
    }

    if (r === -1) return usedMask === (1 << pieces.length) - 1;

    for (let pIdx = 0; pIdx < pieces.length; pIdx++) {
      if (!(usedMask & (1 << pIdx))) {
        const currentRots = pieceRotations[pIdx];
        for (const shape of currentRots) {
          for (let sr = 0; sr < shape.length; sr++) {
            for (let sc = 0; sc < shape[0].length; sc++) {
              if (shape[sr][sc] === 1) {
                const startR = r - sr;
                const startC = c - sc;

                if (startR < 0 || startC < 0 || startR + shape.length > GRID_ROWS || startC + shape[0].length > GRID_COLS) continue;

                let fits = true;
                for (let i = 0; i < shape.length; i++) {
                  for (let j = 0; j < shape[0].length; j++) {
                    if (shape[i][j] === 1 && grid[startR + i][startC + j] !== 0) {
                      fits = false;
                      break;
                    }
                  }
                  if (!fits) break;
                }

                if (fits) {
                  for (let i = 0; i < shape.length; i++) {
                    for (let j = 0; j < shape[0].length; j++) {
                      if (shape[i][j] === 1) grid[startR + i][startC + j] = pIdx + 1;
                    }
                  }

                  if (solve(usedMask | (1 << pIdx))) return true;

                  for (let i = 0; i < shape.length; i++) {
                    for (let j = 0; j < shape[0].length; j++) {
                      if (shape[i][j] === 1) grid[startR + i][startC + j] = 0;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return false;
  };

  if (!checkIslands(grid)) return false;
  return solve(0);
};
