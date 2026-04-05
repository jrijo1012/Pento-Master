
export type PieceShape = number[][];

export interface Piece {
  id: string;
  shape: PieceShape;
  color: string;
  glow: string;
}

export interface PlacedPiece {
  id: string;
  shape: PieceShape;
  row: number;
  col: number;
  color: string;
  glow: string;
}

export interface HistoryState {
  placedPieces: PlacedPiece[];
  allPieces: Piece[];
  currentPieceIndex: number;
}

export interface Skin {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bg: string;
  grid: string;
  palette: string[];
  isLight?: boolean;
  glowIntensity?: number;
  pattern?: 'grid' | 'dots' | 'scanlines' | 'none';
  blockerStyle?: 'cyber' | 'retro' | 'minimal' | 'glass';
}

export interface MusicTrack {
  id: string;
  name: string;
  url: string;
}
