
import { Piece, Skin, MusicTrack } from './types';

export const GRID_ROWS = 9;
export const GRID_COLS = 8;

export const LANGUAGES = {
  EN: { id: 'en', name: 'English', flag: '🇺🇸' },
  ES: { id: 'es', name: 'Español', flag: '🇪🇸' },
  FR: { id: 'fr', name: 'Français', flag: '🇫🇷' },
  DE: { id: 'de', name: 'Deutsch', flag: '🇩🇪' },
  PT: { id: 'pt', name: 'Português', flag: '🇵🇹' }
};

export const SKINS: Record<string, Skin> = {
  CYBERPUNK: {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    primary: '#22d3ee', // cyan-400
    secondary: '#d946ef', // fuchsia-500
    bg: '#020205',
    grid: 'rgba(34, 211, 238, 0.05)',
    palette: [
      '#22d3ee', '#d946ef', '#f472b6', '#818cf8', '#c084fc', 
      '#2dd4bf', '#06b6d4', '#ec4899', '#8b5cf6', '#14b8a6',
      '#facc15', '#fb923c', '#f87171', '#38bdf8', '#a78bfa'
    ],
    glowIntensity: 1.5,
    pattern: 'grid',
    blockerStyle: 'cyber'
  },
  RETRO: {
    id: 'retro',
    name: 'Retro CRT',
    primary: '#f59e0b', // amber-500
    secondary: '#10b981', // emerald-500
    bg: '#0a0a05',
    grid: 'rgba(245, 158, 11, 0.05)',
    palette: [
      '#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#8b5cf6', 
      '#f97316', '#eab308', '#06b6d4', '#84cc16', '#d946ef',
      '#dc2626', '#2563eb', '#16a34a', '#9333ea', '#ea580c'
    ],
    glowIntensity: 1.2,
    pattern: 'scanlines',
    blockerStyle: 'retro'
  },
  MINIMAL: {
    id: 'minimal',
    name: 'Minimalist',
    primary: '#94a3b8', // slate-400
    secondary: '#475569', // slate-600
    bg: '#0f172a',
    grid: 'rgba(148, 163, 184, 0.05)',
    palette: [
      '#94a3b8', '#64748b', '#475569', '#cbd5e1', '#e2e8f0', 
      '#1e293b', '#334155', '#475569', '#94a3b8', '#f1f5f9',
      '#0f172a', '#1e293b', '#334155', '#475569', '#64748b'
    ],
    glowIntensity: 0.5,
    pattern: 'dots',
    blockerStyle: 'minimal'
  },
  MINIMAL_LIGHT: {
    id: 'minimal_light',
    name: 'Minimalist Light',
    primary: '#475569', // slate-600
    secondary: '#94a3b8', // slate-400
    bg: '#f8fafc', // slate-50
    grid: 'rgba(71, 85, 105, 0.1)',
    palette: [
      '#475569', '#64748b', '#94a3b8', '#cbd5e1', '#334155', 
      '#1e293b', '#0f172a', '#475569', '#64748b', '#94a3b8',
      '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b'
    ],
    isLight: true,
    glowIntensity: 0.2,
    pattern: 'none',
    blockerStyle: 'minimal'
  },
  VAPORWAVE: {
    id: 'vaporwave',
    name: 'Vaporwave',
    primary: '#ff71ce', // pink
    secondary: '#01cdfe', // cyan
    bg: '#2d004b',
    grid: 'rgba(255, 113, 206, 0.05)',
    palette: [
      '#ff71ce', '#01cdfe', '#05ffa1', '#b967ff', '#fffb96', 
      '#7df9ff', '#ff99cc', '#99ccff', '#ccff99', '#ffcc99',
      '#ffb3ba', '#baffc9', '#bae1ff', '#ffffba', '#ffdfba'
    ],
    glowIntensity: 2.0,
    pattern: 'grid',
    blockerStyle: 'cyber'
  },
  MATRIX: {
    id: 'matrix',
    name: 'Matrix',
    primary: '#00ff41', // matrix green
    secondary: '#008f11', // green
    bg: '#000000',
    grid: 'rgba(0, 255, 65, 0.05)',
    palette: [
      '#00ff41', '#008f11', '#003b00', '#00ff00', '#0d0208', 
      '#004b00', '#008000', '#32cd32', '#228b22', '#006400',
      '#adff2f', '#7cfc00', '#32cd32', '#00fa9a', '#00ff7f'
    ],
    glowIntensity: 1.8,
    pattern: 'scanlines',
    blockerStyle: 'cyber'
  }
};

export const MUSIC_TRACKS: Record<string, MusicTrack> = {
  NONE: { id: 'none', name: 'none', url: '' },
  LOFI: { id: 'lofi', name: 'lofi', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' },
  TECHNO: { id: 'techno', name: 'techno', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  ELECTRONIC: { id: 'electronic', name: 'electronic', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' }
};

export const PENTOMINOES: Piece[] = [
  { id: 'F', color: '#FF00E5', glow: 'rgba(255, 0, 229, 0.6)', shape: [[0, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { id: 'I', color: '#00F3FF', glow: 'rgba(0, 243, 255, 0.6)', shape: [[1], [1], [1], [1], [1]] },
  { id: 'L', color: '#FFD700', glow: 'rgba(255, 215, 0, 0.6)', shape: [[1, 0], [1, 0], [1, 0], [1, 1]] },
  { id: 'P', color: '#39FF14', glow: 'rgba(57, 255, 20, 0.6)', shape: [[1, 1], [1, 1], [1, 0]] },
  { id: 'N', color: '#FF4D00', glow: 'rgba(255, 77, 0, 0.6)', shape: [[1, 1, 0, 0], [0, 1, 1, 1]] },
  { id: 'T', color: '#BC13FE', glow: 'rgba(188, 19, 254, 0.6)', shape: [[1, 1, 1], [0, 1, 0], [0, 1, 0]] },
  { id: 'U', color: '#00FF9F', glow: 'rgba(0, 255, 159, 0.6)', shape: [[1, 0, 1], [1, 1, 1]] },
  { id: 'V', color: '#FF003C', glow: 'rgba(255, 0, 60, 0.6)', shape: [[1, 0, 0], [1, 0, 0], [1, 1, 1]] },
  { id: 'W', color: '#007FFF', glow: 'rgba(0, 127, 255, 0.6)', shape: [[1, 0, 0], [1, 1, 0], [0, 1, 1]] },
  { id: 'X', color: '#FFFF00', glow: 'rgba(255, 255, 0, 0.6)', shape: [[0, 1, 0], [1, 1, 1], [0, 1, 0]] },
  { id: 'Y', color: '#7DF9FF', glow: 'rgba(125, 249, 255, 0.6)', shape: [[1, 1, 1, 1], [0, 1, 0, 0]] },
  { id: 'Z', color: '#FF007F', glow: 'rgba(255, 0, 127, 0.6)', shape: [[1, 1, 0], [0, 1, 0], [0, 1, 1]] },
];

export const SPECIAL_PIECES: Piece[] = [
  { id: 'D1', color: '#FFFFFF', glow: 'rgba(255, 255, 255, 0.4)', shape: [[1, 1]] },
  { id: 'D2', color: '#FFFFFF', glow: 'rgba(255, 255, 255, 0.4)', shape: [[1, 1]] },
  { id: 'L4', color: '#00F3FF', glow: 'rgba(0, 243, 255, 0.4)', shape: [[1, 1, 1, 1]] },
];
