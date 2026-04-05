/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  RotateCw, 
  FlipHorizontal, 
  Trash2, 
  Undo2, 
  Play, 
  Star, 
  Trophy,
  Lightbulb,
  ChevronRight,
  ChevronLeft,
  Timer,
  RotateCcw,
  Cpu,
  Zap,
  LayoutGrid,
  Settings,
  Volume2,
  VolumeX,
  Palette,
  Copy,
  ClipboardPaste,
  X,
  Check,
  Eraser,
  Music,
  Hand,
  MousePointerClick,
  CircleHelp
} from 'lucide-react';
import { motion, AnimatePresence, useAnimationFrame } from 'motion/react';
import confetti from 'canvas-confetti';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Types & Interfaces ---
interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

// --- Memoized Components ---
const GridCell = React.memo(({ 
  r, c, isUnderGhost, isImpossible, currentSkin, ghostColor 
}: { 
  r: number, c: number, isUnderGhost: boolean, isImpossible: boolean, currentSkin: Skin, ghostColor: string 
}) => {
  const glowIntensity = currentSkin.glowIntensity || 1;

  return (
    <div 
      className="border-[0.5px] relative group/cell transition-colors duration-200"
      style={{ 
        borderColor: isImpossible 
          ? 'rgba(239, 68, 68, 0.5)' 
          : (currentSkin.isLight ? 'rgba(0,0,0,0.05)' : `${currentSkin.primary}26`),
        backgroundColor: isUnderGhost ? `${currentSkin.primary}1A` : 'transparent'
      }}
    >
      {/* Grid Pattern Overlay per cell */}
      {currentSkin.pattern === 'dots' && (
        <div className="absolute inset-0 flex items-center justify-center opacity-10">
          <div className="w-0.5 h-0.5 rounded-full" style={{ backgroundColor: currentSkin.primary }} />
        </div>
      )}

      <div 
        className="absolute inset-0 opacity-0 group-hover/cell:opacity-100 transition-opacity"
        style={{ backgroundColor: `${currentSkin.primary}0D` }}
      />
      {isUnderGhost && (
        <div 
          className="absolute inset-0 opacity-[0.2]"
          style={{ 
            backgroundColor: currentSkin.primary,
            boxShadow: !currentSkin.isLight ? `inset 0 0 10px ${currentSkin.primary}44` : 'none'
          }}
        />
      )}
      {isImpossible && (
        <motion.div 
          animate={{ opacity: [0.1, 0.4, 0.1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute inset-0 bg-red-500/10"
        />
      )}
    </div>
  );
});

const ScanlineOverlay = ({ skin }: { skin: Skin }) => {
  if (skin.pattern !== 'scanlines' && skin.id !== 'retro' && skin.id !== 'matrix') return null;
  return (
    <div className="absolute inset-0 pointer-events-none z-[60] overflow-hidden opacity-[0.05]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[length:100%_2px]" />
      <motion.div 
        animate={{ y: ['-100%', '100%'] }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className="absolute inset-x-0 h-20 bg-gradient-to-b from-transparent via-current to-transparent opacity-20"
        style={{ color: skin.primary }}
      />
    </div>
  );
};

const RandomGridPulse = ({ skin }: { skin: Skin }) => {
  const [pulse, setPulse] = useState<{ type: 'row' | 'col', index: number } | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      const type = Math.random() > 0.5 ? 'row' : 'col';
      const index = Math.floor(Math.random() * (type === 'row' ? GRID_ROWS : GRID_COLS));
      setPulse({ type, index });
      setTimeout(() => setPulse(null), 1000);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  if (!pulse || skin.isLight) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 0.15, 0] }}
      transition={{ duration: 1 }}
      className="absolute pointer-events-none z-[55]"
      style={{
        top: pulse.type === 'row' ? `${(pulse.index / GRID_ROWS) * 100}%` : 0,
        left: pulse.type === 'col' ? `${(pulse.index / GRID_COLS) * 100}%` : 0,
        width: pulse.type === 'row' ? '100%' : `${(1 / GRID_COLS) * 100}%`,
        height: pulse.type === 'col' ? '100%' : `${(1 / GRID_ROWS) * 100}%`,
        backgroundColor: skin.primary,
        boxShadow: `0 0 20px ${skin.primary}`,
        filter: 'blur(8px)'
      }}
    />
  );
};

const ParticleSystem = ({ particles }: { particles: Particle[] }) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-[70]">
      {particles.map(p => (
        <div 
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            opacity: p.life,
            boxShadow: `0 0 10px ${p.color}`,
            transform: 'translate(-50%, -50%)'
          }}
        />
      ))}
    </div>
  );
};

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { 
  PieceShape, 
  Piece, 
  PlacedPiece, 
  HistoryState, 
  Skin, 
  MusicTrack 
} from './types';
import { 
  GRID_ROWS, 
  GRID_COLS, 
  LANGUAGES, 
  SKINS, 
  MUSIC_TRACKS, 
  PENTOMINOES, 
  SPECIAL_PIECES 
} from './constants';
import { 
  rotateMatrix, 
  flipMatrix, 
  encodeLevel, 
  decodeLevel, 
  canSolve 
} from './utils/gameLogic';

const TRANSLATIONS = {
  en: {
    newProtocol: "New Protocol",
    resumeSession: "Resume Session",
    systemConfig: "System Config",
    neuralLogic: "Neural Logic Engine",
    advancedSpatial: "Advanced Spatial Logic Engine",
    sector: "Sector",
    menu: "Menu",
    rotate: "Rotate",
    flip: "Flip",
    undo: "Undo",
    reset: "Reset",
    settings: "Settings",
    language: "Language",
    volume: "Volume",
    skin: "Skin",
    back: "Back",
    apply: "Apply Changes",
    syncComplete: "Sync Complete",
    neuralSector: "Neural Sector {n} Secured",
    nextProtocol: "Next Protocol",
    audioOutput: "Audio Output",
    visualSkin: "Visual Skin",
    node: "Node {current} / {total}",
    allNodes: "All Nodes Synced",
    neuralLink: "Neural Link Established",
    victory: "Final Victory!",
    infiniteMode: "Infinite Mode Activated",
    workshop: "Workshop",
    testLevel: "Test Level",
    shareLevel: "Share Level",
    importLevel: "Import Level",
    invalidCode: "Invalid Code",
    solvable: "Level is solvable!",
    unsolvable: "Level might be unsolvable",
    placingBlockers: "Place 4 Blockers",
    copyCode: "Copy Code",
    copied: "Copied!",
    playLevel: "Play Level",
    testing: "Testing...",
    enterCode: "Enter Level Code",
    tutorial: "Tutorial",
    ranked: "Ranked",
    neonFx: "Neon FX",
    levelSelect: "Level Select",
    bestTime: "Best Time",
    howToPlay: "How to Play",
    tutorialText: "Drag pieces to the grid to fill all empty spaces. Use blockers to create your own challenges in the workshop!",
    close: "Close",
    music: "Music",
    lofi: "Lo-fi",
    techno: "Techno",
    electronic: "Electronic",
    none: "None",
    deleteProgress: "Delete Progress",
    confirmDelete: "Are you sure you want to delete all progress?",
    skins: "Skins",
    backToMenu: "Back to Menu",
    vibration: "Vibration",
    hint: "Hint",
    recharging: "Recharging...",
    formatSector: "Format Sector",
    confirmFormat: "Do you want to alter this sector?",
    unsolvableState: "No solution possible with current pieces",
    clearBoard: "Clear Board",
    confirmClear: "Do you want to clear the board?",
    hintAvailable: "Hint found for another piece",
    controlMode: "Control Mode",
    gestures: "Gestures",
    buttons: "Buttons",
    shakeToFlip: "Quick Move to Flip",
    doubleTapToReturn: "Double Tap to Return to Tray",
  },
  es: {
    newProtocol: "Nuevo Protocolo",
    resumeSession: "Reanudar Sesión",
    systemConfig: "Config. Sistema",
    neuralLogic: "Motor Lógico Neural",
    advancedSpatial: "Motor Lógico Espacial Avanzado",
    sector: "Sector",
    menu: "Menú",
    rotate: "Rotar",
    flip: "Girar",
    undo: "Deshacer",
    reset: "Reiniciar",
    settings: "Ajustes",
    language: "Idioma",
    volume: "Volumen",
    skin: "Apariencia",
    back: "Volver",
    apply: "Aplicar Cambios",
    syncComplete: "Sincronización Completa",
    neuralSector: "Sector Neural {n} Asegurado",
    nextProtocol: "Siguiente Protocolo",
    audioOutput: "Salida de Audio",
    visualSkin: "Apariencia Visual",
    node: "Nodo {current} / {total}",
    allNodes: "Todos los Nodos Sincronizados",
    neuralLink: "Enlace Neural Establecido",
    victory: "¡Victoria Final!",
    infiniteMode: "Modo Infinito Activado",
    workshop: "Taller",
    testLevel: "Probar Nivel",
    shareLevel: "Compartir Nivel",
    importLevel: "Importar Nivel",
    invalidCode: "Código Inválido",
    solvable: "¡El nivel es resoluble!",
    unsolvable: "El nivel podría no ser resoluble",
    placingBlockers: "Coloca 4 Bloqueos",
    copyCode: "Copiar Código",
    copied: "¡Copiado!",
    playLevel: "Jugar Nivel",
    testing: "Probando...",
    enterCode: "Ingresa el Código",
    tutorial: "Tutorial",
    ranked: "Clasificado",
    neonFx: "Neon FX",
    levelSelect: "Selección de Nivel",
    bestTime: "Mejor Tiempo",
    howToPlay: "Cómo Jugar",
    tutorialText: "Arrastra las piezas al tablero para llenar todos los espacios. ¡Usa bloqueos para crear tus propios retos en el taller!",
    close: "Cerrar",
    music: "Música",
    lofi: "Lo-fi",
    techno: "Techno",
    electronic: "Electrónica",
    none: "Ninguna",
    deleteProgress: "Borrar Progreso",
    confirmDelete: "¿Estás seguro de que quieres borrar todo el progreso?",
    skins: "Apariencias",
    backToMenu: "Volver al Menú",
    vibration: "Vibración",
    hint: "Pista",
    recharging: "Recargando...",
    formatSector: "Alterar Sector",
    confirmFormat: "¿Quieres alterar este sector?",
    unsolvableState: "No hay solución con las piezas actuales",
    clearBoard: "Vaciar Tablero",
    confirmClear: "¿Quieres vaciar el tablero?",
    hintAvailable: "Pista encontrada para otra pieza",
    controlMode: "Modo de Control",
    gestures: "Gestos",
    buttons: "Botones",
    shakeToFlip: "Mover Rápido para Voltear",
    doubleTapToReturn: "Doble Toque para Devolver a Bandeja",
  },
  fr: {
    newProtocol: "Nouveau Protocole",
    resumeSession: "Reprendre Session",
    systemConfig: "Config. Système",
    neuralLogic: "Moteur Logique Neural",
    advancedSpatial: "Moteur Logique Spatial Avancé",
    sector: "Secteur",
    menu: "Menu",
    rotate: "Pivoter",
    flip: "Retourner",
    undo: "Annuler",
    reset: "Réinitialiser",
    settings: "Paramètres",
    language: "Langue",
    volume: "Volume",
    skin: "Apparence",
    back: "Retour",
    apply: "Appliquer",
    syncComplete: "Sync Complète",
    neuralSector: "Secteur Neural {n} Sécurisé",
    nextProtocol: "Protocole Suivant",
    audioOutput: "Sortie Audio",
    visualSkin: "Apparence Visuelle",
    node: "Nœud {current} / {total}",
    allNodes: "Tous les Nœuds Synchronisés",
    neuralLink: "Lien Neural Établi",
    victory: "Victoire Finale !",
    infiniteMode: "Mode Infini Activé",
    workshop: "Atelier",
    testLevel: "Tester le Niveau",
    shareLevel: "Partager le Niveau",
    importLevel: "Importer le Niveau",
    invalidCode: "Code Invalide",
    solvable: "Le niveau est résoluble !",
    unsolvable: "Le niveau pourrait être insoluble",
    placingBlockers: "Placez 4 Bloqueurs",
    copyCode: "Copiar le Code",
    copied: "Copié !",
    playLevel: "Jouer le Niveau",
    testing: "Test en cours...",
    enterCode: "Entrez le Code",
    tutorial: "Tutoriel",
    ranked: "Classé",
    neonFx: "Neon FX",
    levelSelect: "Sélection de Niveau",
    bestTime: "Meilleur Temps",
    howToPlay: "Comment Jouer",
    tutorialText: "Faites glisser les pièces sur la grille pour remplir tous les espaces vides. Utilisez des bloqueurs pour créer vos propres défis dans l'atelier !",
    close: "Fermer",
    music: "Musique",
    lofi: "Lo-fi",
    techno: "Techno",
    electronic: "Électronique",
    none: "Aucune",
    deleteProgress: "Supprimer la Progression",
    confirmDelete: "Êtes-vous sûr de vouloir supprimer toute la progression ?",
    skins: "Apparences",
    backToMenu: "Retour au Menu",
    vibration: "Vibration",
    hint: "Indice",
    recharging: "Recharge...",
    clearBoard: "Effacer le Plateau",
    confirmClear: "Voulez-vous effacer le plateau ?",
    hintAvailable: "Indice trouvé pour une autre pièce",
    gestures: "Gestes",
    buttons: "Boutons",
    shakeToFlip: "Mouvement Rapide pour Retourner",
    doubleTapToReturn: "Double Tap pour Retourner au Plateau",
  },
  de: {
    newProtocol: "Neues Protokoll",
    resumeSession: "Sitzung Fortsetzen",
    systemConfig: "Systemkonfig",
    neuralLogic: "Neurale Logik-Engine",
    advancedSpatial: "Erweiterte Räumliche Logik-Engine",
    sector: "Sektor",
    menu: "Menü",
    rotate: "Drehen",
    flip: "Spiegeln",
    undo: "Rückgängig",
    reset: "Zurücksetzen",
    settings: "Einstellungen",
    language: "Sprache",
    volume: "Lautstärke",
    skin: "Skin",
    back: "Zurück",
    apply: "Änderungen Übernehmen",
    syncComplete: "Sync Abgeschlossen",
    neuralSector: "Neuraler Sektor {n} Gesichert",
    nextProtocol: "Nächstes Protokoll",
    audioOutput: "Audioausgabe",
    visualSkin: "Visueller Skin",
    node: "Knoten {current} / {total}",
    allNodes: "Alle Knoten Synchronisiert",
    neuralLink: "Neurale Verbindung Hergestellt",
    victory: "Finaler Sieg!",
    infiniteMode: "Unendlich-Modus Aktiviert",
    workshop: "Werkstatt",
    testLevel: "Level Testen",
    shareLevel: "Level Teilen",
    importLevel: "Level Importieren",
    invalidCode: "Ungültiger Code",
    solvable: "Level ist lösbar!",
    unsolvable: "Level könnte unlösbar sein",
    placingBlockers: "4 Blocker Platzieren",
    copyCode: "Code Kopieren",
    copied: "Kopiert!",
    playLevel: "Level Spielen",
    testing: "Prüfen...",
    enterCode: "Code Eingeben",
    tutorial: "Tutorial",
    ranked: "Klassifiziert",
    neonFx: "Neon FX",
    levelSelect: "Levelauswahl",
    bestTime: "Bestzeit",
    howToPlay: "Spielanleitung",
    tutorialText: "Ziehen Sie die Teile auf das Gitter, um alle leeren Felder zu füllen. Verwenden Sie Blocker, um Ihre eigenen Herausforderungen in der Werkstatt zu erstellen!",
    close: "Schließen",
    music: "Musik",
    lofi: "Lo-fi",
    techno: "Techno",
    electronic: "Elektronisch",
    none: "Keine",
    deleteProgress: "Fortschritt Löschen",
    confirmDelete: "Sind Sie sicher, dass Sie den gesamten Fortschritt löschen möchten?",
    skins: "Skins",
    backToMenu: "Zurück zum Menü",
    vibration: "Vibration",
    hint: "Hinweis",
    recharging: "Wird geladen...",
    clearBoard: "Spielfeld leeren",
    confirmClear: "Möchtest du das Spielfeld leeren?",
    hintAvailable: "Hinweis für ein anderes Teil gefunden",
    gestures: "Gesten",
    buttons: "Tasten",
    shakeToFlip: "Schnelle Bewegung zum Spiegeln",
    doubleTapToReturn: "Doppeltippen zum Zurücklegen",
  },
  pt: {
    newProtocol: "Novo Protocolo",
    resumeSession: "Retomar Sessão",
    systemConfig: "Config. Sistema",
    neuralLogic: "Motor Lógico Neural",
    advancedSpatial: "Motor Lógico Espacial Avançado",
    sector: "Setor",
    menu: "Menu",
    rotate: "Girar",
    flip: "Inverter",
    undo: "Desfazer",
    reset: "Reiniciar",
    settings: "Ajustes",
    language: "Idioma",
    volume: "Volume",
    skin: "Aparência",
    back: "Voltar",
    apply: "Aplicar Alterações",
    syncComplete: "Sincronização Completa",
    neuralSector: "Setor Neural {n} Seguro",
    nextProtocol: "Próximo Protocolo",
    audioOutput: "Saída de Áudio",
    visualSkin: "Aparência Visual",
    node: "Nó {current} / {total}",
    allNodes: "Todos os Nós Sincronizados",
    neuralLink: "Link Neural Estabelecido",
    victory: "Vitória Final!",
    infiniteMode: "Modo Infinito Ativado",
    workshop: "Oficina",
    testLevel: "Testar Nível",
    shareLevel: "Compartilhar Nível",
    importLevel: "Importar Nível",
    invalidCode: "Código Inválido",
    solvable: "O nível é resolúvel!",
    unsolvable: "O nível pode ser irresolúvel",
    placingBlockers: "Coloque 4 Bloqueios",
    copyCode: "Copiar Código",
    copied: "Copiado!",
    playLevel: "Jogar Nível",
    testing: "Testando...",
    enterCode: "Inserir Código",
    tutorial: "Tutorial",
    ranked: "Classificado",
    neonFx: "Neon FX",
    levelSelect: "Seleção de Nível",
    bestTime: "Melhor Tempo",
    howToPlay: "Como Jogar",
    tutorialText: "Arraste as peças para a grade para preencher todos os espaços vazios. Use bloqueios para criar seus próprios desafios na oficina!",
    close: "Fechar",
    music: "Música",
    lofi: "Lo-fi",
    techno: "Techno",
    electronic: "Eletrônica",
    none: "Nenhuma",
    deleteProgress: "Apagar Progresso",
    confirmDelete: "Tem certeza de que deseja apagar todo o progresso?",
    skins: "Aparências",
    backToMenu: "Voltar ao Menu",
    vibration: "Vibração",
    hint: "Dica",
    recharging: "Recarregando...",
    gestures: "Gestos",
    buttons: "Botões",
    shakeToFlip: "Movimento Rápido para Inverter",
    doubleTapToReturn: "Toque Duplo para Devolver à Bandeja",
  },
};

const getPieceStyle = (id: string, skin: Skin) => {
  // Use a consistent hash for the ID to pick a color from the palette
  const allIds = ['F', 'I', 'L', 'P', 'N', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'D1', 'D2', 'L4'];
  const baseId = id.split('-')[0];
  const index = allIds.indexOf(baseId);
  
  const palette = skin.palette && skin.palette.length > 0 
    ? skin.palette 
    : [skin.primary, skin.secondary];
    
  // Use the index to pick a color, ensuring it's stable for each piece type
  const color = palette[index % palette.length] || skin.primary;
  const glowIntensity = skin.glowIntensity || 1;
  
  return {
    color,
    glow: skin.isLight ? `${color}33` : `${color}${Math.floor(glowIntensity * 136).toString(16).padStart(2, '0')}`
  };
};

// --- Components ---

const ThematicBlocker = React.memo(({ color, isLight, skinId, skin }: { color: string, isLight?: boolean, skinId: string, skin: Skin }) => {
  const [binary, setBinary] = useState("0");
  const [isBlinking, setIsBlinking] = useState(true);
  
  useEffect(() => {
    const binaryInterval = setInterval(() => {
      setBinary(prev => prev === "0" ? "1" : "0");
    }, 800);
    
    const blinkInterval = setInterval(() => {
      setIsBlinking(prev => !prev);
    }, 400);
    
    return () => {
      clearInterval(binaryInterval);
      clearInterval(blinkInterval);
    };
  }, []);

  const glowIntensity = skin.glowIntensity || 1;

  return (
    <div className="w-full h-full p-0.5">
      <div className={cn(
        "w-full h-full rounded-md border flex items-center justify-center relative overflow-hidden transition-all duration-500",
        isLight ? "bg-slate-200/50 border-slate-300/50" : "bg-black/60 border-white/20 shadow-inner"
      )}
      style={{ 
        borderColor: isBlinking ? `${color}${Math.floor(glowIntensity * 40).toString(16)}` : `${color}22`,
        boxShadow: isBlinking ? `inset 0 0 ${10 * glowIntensity}px ${color}33` : 'none'
      }}
      >
        {skin.blockerStyle === 'cyber' && (
          <div
            className="font-mono text-[24px] sm:text-[32px] font-black select-none"
            style={{ 
              color,
              textShadow: `0 0 ${10 * glowIntensity}px ${color}88`
            }}
          >
            {binary}
          </div>
        )}

        {skin.blockerStyle === 'retro' && (
          <div className="flex flex-col items-center gap-0.5">
            <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: color, boxShadow: `0 0 ${10 * glowIntensity}px ${color}` }} />
            <div className="w-4 h-0.5 rounded-full opacity-50" style={{ backgroundColor: color }} />
          </div>
        )}

        {skin.blockerStyle === 'minimal' && (
          <div className="w-2 h-2 rotate-45 border-2" style={{ borderColor: color, opacity: isBlinking ? 1 : 0.3 }} />
        )}
        
        {/* Subtle scanline effect for blockers */}
        {skin.pattern === 'scanlines' && (
          <div className="absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%)] bg-[length:100%_3px]" />
        )}
        
        {/* Glitch overlay */}
        {!isBlinking && skin.blockerStyle === 'cyber' && (
          <div className="absolute inset-0 bg-white/5 mix-blend-overlay animate-pulse" />
        )}
      </div>
    </div>
  );
});

const CyberBackground = ({ skin }: { skin: Skin }) => {
  const { color, isLight, pattern, glowIntensity = 1 } = { color: skin.primary, isLight: skin.isLight, pattern: skin.pattern, glowIntensity: skin.glowIntensity };
  return (
    <div className={cn(
      "absolute inset-0 overflow-hidden pointer-events-none transition-colors duration-1000",
      isLight ? "bg-slate-50 opacity-100" : "bg-transparent opacity-30"
    )}>
      <div 
        className="absolute inset-0" 
        style={{ 
          background: isLight 
            ? `radial-gradient(circle at 50% 50%, ${color}11 0%, transparent 80%)`
            : `radial-gradient(circle at 50% 50%, ${color}22 0%, transparent 70%)` 
        }} 
      />
      
      {/* Animated Lines */}
      <div className="absolute inset-0 flex justify-around opacity-10">
        {Array.from({ length: 15 }).map((_, i) => (
          <motion.div
            key={`bg-line-${i}`}
            initial={{ y: -200, opacity: 0 }}
            animate={{ 
              y: ['0vh', '110vh'],
              opacity: [0, 0.5, 0]
            }}
            transition={{ 
              duration: Math.random() * 10 + 10, 
              repeat: Infinity,
              delay: Math.random() * 10,
              ease: "linear"
            }}
            className="w-[1px] h-40 bg-gradient-to-b from-transparent via-current to-transparent"
            style={{ color }}
          />
        ))}
      </div>

      {/* Pattern Overlay */}
      <div 
        className={cn(
          "absolute inset-0 transition-opacity duration-1000",
          isLight ? "opacity-[0.05]" : "opacity-[0.08]"
        )}
        style={{ 
          backgroundImage: pattern === 'grid' 
            ? `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`
            : pattern === 'scanlines'
            ? `linear-gradient(rgba(18,16,16,0) 50%, ${color}22 50%)`
            : pattern === 'dots'
            ? `radial-gradient(${color} 1px, transparent 1px)`
            : 'none',
          backgroundSize: pattern === 'grid' ? '40px 40px' : pattern === 'scanlines' ? '100% 4px' : '20px 20px'
        }}
      />

      {/* Extra Neon Glow for specific skins */}
      {!isLight && glowIntensity > 1.5 && (
        <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-current opacity-5" style={{ color }} />
      )}
    </div>
  );
};

const VictoryParticles = ({ color }: { color: string }) => {
  const particles = Array.from({ length: 50 });
  return (
    <div className="fixed inset-0 pointer-events-none z-[201] overflow-hidden">
      {particles.map((_, i) => (
        <motion.div
          key={`particle-${i}`}
          initial={{ 
            x: "50vw", 
            y: "50vh", 
            scale: 0,
            opacity: 1 
          }}
          animate={{ 
            x: `${Math.random() * 100}vw`, 
            y: `${Math.random() * 100}vh`,
            scale: Math.random() * 2 + 0.5,
            opacity: 0,
            rotate: Math.random() * 720
          }}
          transition={{ 
            duration: Math.random() * 3 + 1.5, 
            ease: "easeOut",
            delay: Math.random() * 0.2
          }}
          className="absolute w-1.5 h-1.5 rounded-sm"
          style={{ 
            backgroundColor: color,
            boxShadow: `0 0 15px ${color}, 0 0 30px ${color}`
          }}
        />
      ))}
    </div>
  );
};

const NeuralPulse = ({ cells, color }: { cells: {r: number, c: number}[], color: string }) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-[50]">
      {cells.map((cell, i) => (
        <motion.div
          key={`pulse-${cell.r}-${cell.c}-${i}`}
          initial={{ opacity: 0.8, scale: 0.8 }}
          animate={{ opacity: 0, scale: 2 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="absolute rounded-sm"
          style={{
            top: `${(cell.r / GRID_ROWS) * 100}%`,
            left: `${(cell.c / GRID_COLS) * 100}%`,
            width: `${100 / GRID_COLS}%`,
            height: `${100 / GRID_ROWS}%`,
            backgroundColor: color,
            boxShadow: `0 0 20px ${color}`,
            filter: 'blur(4px)'
          }}
        />
      ))}
    </div>
  );
};

// --- Utilities (REMOVED - MOVED TO gameLogic.ts) ---

// --- Components ---

export default function App() {
  // --- State ---
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING' | 'GAMEOVER' | 'WORKSHOP'>('MENU');
  const [level, setLevel] = useState(1);
  const [time, setTime] = useState(0);
  const [blockers, setBlockers] = useState<{r: number, c: number}[]>([]);
  const [workshopBlockers, setWorkshopBlockers] = useState<{r: number, c: number}[]>([]);
  const [isSolvable, setIsSolvable] = useState<boolean | null>(null);
  const [importCode, setImportCode] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [showCopied, setShowCopied] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSkinsModal, setShowSkinsModal] = useState(false);
  const [showLevelsModal, setShowLevelsModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [levelStars, setLevelStars] = useState<Record<number, {stars: number, time: number}>>(() => {
    try {
      const saved = localStorage.getItem('pentomaster_stars');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      console.error("Error parsing level stars:", e);
      return {};
    }
  });
  const [placedPieces, setPlacedPieces] = useState<PlacedPiece[]>([]);
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [currentPieceIndex, setCurrentPieceIndex] = useState(0);
  const [currentPiece, setCurrentPiece] = useState<Piece | null>(null);
  const [allPieces, setAllPieces] = useState<Piece[]>([]);
  const [initialPieces, setInitialPieces] = useState<Piece[]>([]);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragStartPos, setDragStartPos] = useState<{ x: number, y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [ghostPos, setGhostPos] = useState<{ row: number, col: number } | null>(null);
  const prevGhostPosRef = useRef<{ row: number, col: number } | null>(null);
  
  // Settings & Skins
  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [lastTap, setLastTap] = useState<{id: string, time: number} | null>(null);
  const [impossibleCells, setImpossibleCells] = useState<{row: number, col: number}[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const particleIdRef = useRef(0);

  useAnimationFrame((time) => {
    if (particles.length === 0) return;
    setParticles(prev => prev
      .map(p => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy,
        life: p.life - 0.02
      }))
      .filter(p => p.life > 0)
    );
  });

  const createBurst = (row: number, col: number, shape: number[][], color: string) => {
    const newParticles: Particle[] = [];
    shape.forEach((rArr, rIdx) => {
      rArr.forEach((cell, cIdx) => {
        if (cell === 1) {
          const centerX = ((col + cIdx + 0.5) / GRID_COLS) * 100;
          const centerY = ((row + rIdx + 0.5) / GRID_ROWS) * 100;
          
          for (let i = 0; i < 12; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 1.5 + 0.5;
            newParticles.push({
              id: particleIdRef.current++,
              x: centerX,
              y: centerY,
              color,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 1.0,
              size: Math.random() * 5 + 3
            });
          }
        }
      });
    });
    setParticles(prev => [...prev, ...newParticles].slice(-200)); // Cap particles
  };

  const [pickingPieceId, setPickingPieceId] = useState<string | null>(null);
  const pendingPickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [volume, setVolume] = useState(50);
  const [currentMusic, setCurrentMusic] = useState<string>(() => {
    return localStorage.getItem('pentomaster_music') || 'none';
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentSkin, setCurrentSkin] = useState(SKINS.CYBERPUNK);
  const [vibrationEnabled, setVibrationEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('pentomaster_vibration');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      console.error("Error parsing vibration setting:", e);
      return true;
    }
  });
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [hints, setHints] = useState(1);
  const [lastHintTime, setLastHintTime] = useState<number>(Date.now());
  const [pulseCells, setPulseCells] = useState<{r: number, c: number}[]>([]);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [lastTrayTap, setLastTrayTap] = useState<number>(0);
  const [isGlitching, setIsGlitching] = useState(false);
  const isMobile = typeof window !== 'undefined' && /Mobi|Android/i.test(window.navigator.userAgent);

  // Load skin on mount
  useEffect(() => {
    const savedSkinId = localStorage.getItem('pentomaster_skin');
    if (savedSkinId) {
      const skin = Object.values(SKINS).find(s => s.id === savedSkinId);
      if (skin) setCurrentSkin(skin);
    }
  }, []);

  // Save skin on change
  useEffect(() => {
    localStorage.setItem('pentomaster_skin', currentSkin.id);
  }, [currentSkin]);

  useEffect(() => {
    localStorage.setItem('pentomaster_vibration', JSON.stringify(vibrationEnabled));
  }, [vibrationEnabled]);

  const [currentLang, setCurrentLang] = useState<string>(() => {
    const saved = localStorage.getItem('pentomaster_lang');
    return saved || 'en';
  });

  const t = useCallback((key: keyof typeof TRANSLATIONS['en'], params?: Record<string, any>) => {
    let text = (TRANSLATIONS as any)[currentLang][key] || TRANSLATIONS['en'][key] || key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, v);
      });
    }
    return text;
  }, [currentLang]);

  const gridRef = useRef<HTMLDivElement>(null);
  const shakeRef = useRef({ lastX: 0, lastTime: 0, direction: 0, count: 0 });

  const triggerHaptic = useCallback((pattern: number | number[] = 10) => {
    if (vibrationEnabled && window.navigator.vibrate) {
      window.navigator.vibrate(pattern);
    }
  }, [vibrationEnabled]);

  // --- Impossible Hole Detection ---
  useEffect(() => {
    // Don't show impossible holes if the game hasn't started or no pieces are placed yet
    // This avoids the "everything is red" flash at the start of a level
    if (gameState !== 'PLAYING' || placedPieces.length === 0) {
      setImpossibleCells([]);
      return;
    }
    
    // Create a grid representation
    const grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(0));
    
    // Mark blockers
    blockers.forEach(b => {
      if (b.r >= 0 && b.r < GRID_ROWS && b.c >= 0 && b.c < GRID_COLS) {
        grid[b.r][b.c] = 1;
      }
    });
    
    // Mark placed pieces
    placedPieces.forEach(p => {
      p.shape.forEach((row, rIdx) => {
        row.forEach((cell, cIdx) => {
          if (cell === 1) {
            const r = p.row + rIdx;
            const c = p.col + cIdx;
            if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) {
              grid[r][c] = 1;
            }
          }
        });
      });
    });

    // Find connected components of 0s (empty spaces)
    const visited = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    const newImpossibleCells: {row: number, col: number}[] = [];

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === 0 && !visited[r][c]) {
          const component: {row: number, col: number}[] = [];
          const queue = [{r, c}];
          visited[r][c] = true;

          while (queue.length > 0) {
            const curr = queue.shift()!;
            component.push({row: curr.r, col: curr.c});

            const neighbors = [
              {r: curr.r - 1, c: curr.c},
              {r: curr.r + 1, c: curr.c},
              {r: curr.r, c: curr.c - 1},
              {r: curr.r, c: curr.c + 1},
            ];

            for (const n of neighbors) {
              if (n.r >= 0 && n.r < GRID_ROWS && n.c >= 0 && n.c < GRID_COLS && 
                  grid[n.r][n.c] === 0 && !visited[n.r][n.c]) {
                visited[n.r][n.c] = true;
                queue.push(n);
              }
            }
          }

          // A component is impossible if its size is 1 or 3 (as per user request)
          if (component.length === 1 || component.length === 3) {
            newImpossibleCells.push(...component);
          }
        }
      }
    }
    setImpossibleCells(newImpossibleCells);
  }, [placedPieces, blockers, gameState]);

  // --- Initialization ---
  const saveGameState = useCallback((state: any) => {
    localStorage.setItem('pentomaster_save', JSON.stringify(state));
  }, []);

  const loadGameState = useCallback(() => {
    const saved = localStorage.getItem('pentomaster_save');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  }, []);

  const initLevel = useCallback((resume = false, customBlockers?: {r: number, c: number}[]) => {
    setIsGlitching(true);
    setTimeout(() => {
      if (resume) {
        const saved = loadGameState();
        if (saved) {
          setLevel(saved.level);
          setTime(saved.time);
          setBlockers(saved.blockers);
          setPlacedPieces(saved.placedPieces);
          setAllPieces(saved.allPieces);
          const reconstructedInitial = saved.initialPieces || [
            ...saved.placedPieces.map((p: any) => ({ id: p.id, shape: p.shape, color: p.color, glow: p.glow })),
            ...saved.allPieces
          ];
          setInitialPieces(reconstructedInitial);
          setCurrentPieceIndex(saved.currentPieceIndex);
          setCurrentPiece(saved.allPieces[saved.currentPieceIndex]);
          setGameState('PLAYING');
          setIsGlitching(false);
          return;
        }
      }

      const shuffled = [...PENTOMINOES, ...SPECIAL_PIECES].sort(() => Math.random() - 0.5);
      setAllPieces(shuffled);
      setInitialPieces(shuffled);
      setCurrentPiece(shuffled[0]);
      setCurrentPieceIndex(0);
      setPlacedPieces([]);
      setHistory([]);
      setTime(0);
      setGhostPos(null);

      if (customBlockers) {
        setBlockers(customBlockers);
        setGameState('PLAYING');
        setIsGlitching(false);
        return;
      }

      const generateBlockers = () => {
        let attempts = 0;
        const pieces = [...PENTOMINOES, ...SPECIAL_PIECES];
        
        while (attempts < 100) {
          const newBlockers: {r: number, c: number}[] = [];
          let blockerAttempts = 0;
          
          while (newBlockers.length < 4 && blockerAttempts < 100) {
            blockerAttempts++;
            const r = Math.floor(Math.random() * GRID_ROWS);
            const c = Math.floor(Math.random() * GRID_COLS);
            
            // Avoid adjacent blockers
            const isAdjacent = newBlockers.some(b => Math.abs(b.r - r) <= 1 && Math.abs(b.c - c) <= 1);
            if (isAdjacent) continue;

            // Check if this blocker isolates a cell
            const isIsolating = (row: number, col: number) => {
              const neighbors = [
                {r: row-1, c: col}, {r: row+1, c: col},
                {r: row, c: col-1}, {r: row, c: col+1}
              ];
              const blockedCount = neighbors.filter(n => {
                if (n.r < 0 || n.r >= GRID_ROWS || n.c < 0 || n.c >= GRID_COLS) return true;
                if (newBlockers.some(b => b.r === n.r && b.c === n.c)) return true;
                if (n.r === r && n.c === c) return true; // The potential new blocker
                return false;
              }).length;
              return blockedCount === 4;
            };

            // Check all neighbors of the potential blocker to see if they become isolated
            const neighbors = [{r: r-1, c: c}, {r: r+1, c: c}, {r: r, c: c-1}, {r: r, c: c+1}];
            const isolatesAny = neighbors.some(n => {
              if (n.r < 0 || n.r >= GRID_ROWS || n.c < 0 || n.c >= GRID_COLS) return false;
              return isIsolating(n.r, n.c);
            });

            if (!isolatesAny && !newBlockers.some(b => b.r === r && b.c === c)) {
              newBlockers.push({ r, c });
            }
          }

          if (newBlockers.length === 4) {
            // Verify solvability
            if (canSolve(newBlockers, pieces)) {
              return newBlockers;
            }
          }
          attempts++;
        }
        
        // Fallback to a known solvable configuration if we can't find one (unlikely)
        return [{r: 0, c: 0}, {r: 0, c: 5}, {r: 4, c: 0}, {r: 4, c: 5}];
      };

      setBlockers(generateBlockers());
      setGameState('PLAYING');
      setIsGlitching(false);
    }, 300);
  }, [loadGameState]);

  // Save state on changes
  useEffect(() => {
    localStorage.setItem('pentomaster_lang', currentLang);
  }, [currentLang]);

  useEffect(() => {
    localStorage.setItem('pentomaster_music', currentMusic);
  }, [currentMusic]);

  // --- Shake Detection (REMOVED ACCELEROMETER) ---
  // Accelerometer logic removed as per user request.
  // Touch-based shake is now handled in handleMove.

  // --- Music Handling ---
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
    }

    const audio = audioRef.current;
    const track = Object.values(MUSIC_TRACKS).find(t => t.id === currentMusic);

    if (track && track.url) {
      // Ensure we don't reload the same track
      if (audio.src !== track.url) {
        audio.src = track.url;
        audio.load();
      }
      
      // Attempt to play
      const playAudio = () => {
        audio.play().catch(e => {
          console.log("Playback pending user interaction:", e);
        });
      };

      playAudio();
    } else {
      audio.pause();
    }
  }, [currentMusic]);

  // Separate effect for volume to avoid playback interruptions
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100;
    }
  }, [volume]);

  // Global interaction listener to "unlock" audio (required by most browsers)
  useEffect(() => {
    const unlockAudio = () => {
      if (audioRef.current && currentMusic !== 'none' && audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
      }
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, [currentMusic]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      saveGameState({
        level,
        time,
        blockers,
        placedPieces,
        allPieces,
        initialPieces,
        currentPieceIndex
      });
    }
  }, [gameState, level, time, blockers, placedPieces, allPieces, initialPieces, currentPieceIndex, saveGameState]);

  // --- Timer ---
  useEffect(() => {
    let interval: number | undefined;
    if (gameState === 'PLAYING') {
      interval = window.setInterval(() => {
        setTime(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [gameState]);

  useEffect(() => {
    let interval: number | undefined;
    if (gameState === 'PLAYING' && hints < 3) {
      interval = window.setInterval(() => {
        const now = Date.now();
        if (now - lastHintTime >= 180000) { // 3 minutes
          setHints(h => Math.min(3, h + 1));
          setLastHintTime(now);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [gameState, hints, lastHintTime]);

  // --- Game Logic ---
  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStars = (s: number) => {
    if (s < 180) return 3;
    if (s < 300) return 2;
    return 1;
  };

  const handlePieceClick = (pieceId: string, e: React.PointerEvent) => {
    const now = Date.now();
    
    if (lastTap && lastTap.id === pieceId && now - lastTap.time < 300) {
      // Double tap detected: Return to tray immediately
      if (pendingPickTimeoutRef.current) {
        clearTimeout(pendingPickTimeoutRef.current);
        pendingPickTimeoutRef.current = null;
      }
      
      const pieceToReturn = placedPieces.find(p => p.id === pieceId);
      if (pieceToReturn) {
        triggerHaptic(10);
        
        const pieceBase: Piece = {
          id: pieceToReturn.id,
          shape: pieceToReturn.shape,
          color: pieceToReturn.color,
          glow: pieceToReturn.glow
        };
        
        setPlacedPieces(prev => prev.filter(p => p.id !== pieceId));
        setAllPieces(prev => [...prev, pieceBase]);
        setCurrentPiece(pieceBase);
        setCurrentPieceIndex(allPieces.length);
        setDragStartPos(null);
        setPickingPieceId(null);
      }
      setLastTap(null);
      return;
    }

    // Single tap: Prepare to pick up from grid
    setLastTap({ id: pieceId, time: now });
    const pieceToPick = placedPieces.find(p => p.id === pieceId);
    
    if (pieceToPick && gridRef.current) {
      triggerHaptic(5);
      setPickingPieceId(pieceId);
      
      // Calculate drag offset based on where the piece was clicked
      const gridRect = gridRef.current.getBoundingClientRect();
      const cellSize = gridRect.width / GRID_COLS;
      
      const relativeX = e.clientX - gridRect.left - (pieceToPick.col * cellSize);
      const relativeY = e.clientY - gridRect.top - (pieceToPick.row * cellSize);
      
      const pieceWidth = cellSize * pieceToPick.shape[0].length;
      const pieceHeight = cellSize * pieceToPick.shape.length;
      
      setDragOffset({
        x: relativeX / pieceWidth,
        y: relativeY / pieceHeight
      });
      
      setDragStartPos({ x: e.clientX, y: e.clientY });

      // Defer moving to tray to avoid duplicate look and allow double-tap
      // We DON'T set currentPiece here yet to avoid showing it in the tray
      if (pendingPickTimeoutRef.current) clearTimeout(pendingPickTimeoutRef.current);
      pendingPickTimeoutRef.current = setTimeout(() => {
        setPlacedPieces(prev => {
          const p = prev.find(item => item.id === pieceId);
          if (p) {
            const newPiece = {
              id: p.id,
              shape: p.shape,
              color: p.color,
              glow: p.glow
            };
            setCurrentPiece(newPiece);
            setPickingPieceId(null);
            return prev.filter(item => item.id !== pieceId);
          }
          return prev;
        });
        pendingPickTimeoutRef.current = null;
      }, 300);
    }
  };

  const handleRotate = () => {
    if (!currentPiece) return;
    triggerHaptic(5);
    const rotated = rotateMatrix(currentPiece.shape);
    setCurrentPiece({ ...currentPiece, shape: rotated });
  };

  const handleFlip = () => {
    if (!currentPiece) return;
    triggerHaptic(5);
    const flipped = flipMatrix(currentPiece.shape);
    setCurrentPiece({ ...currentPiece, shape: flipped });
  };

  const handlePrevPiece = useCallback(() => {
    setCurrentPieceIndex(prev => {
      const nextIdx = (prev - 1 + allPieces.length) % allPieces.length;
      setCurrentPiece(allPieces[nextIdx]);
      return nextIdx;
    });
    triggerHaptic(5);
  }, [allPieces, triggerHaptic]);

  const handleNextPiece = useCallback(() => {
    setCurrentPieceIndex(prev => {
      const nextIdx = (prev + 1) % allPieces.length;
      setCurrentPiece(allPieces[nextIdx]);
      return nextIdx;
    });
    triggerHaptic(5);
  }, [allPieces, triggerHaptic]);

  const handleUseHint = () => {
    if (hints <= 0 || !currentPiece || gameState !== 'PLAYING') return;

    // 1. Prepare current grid state
    const grid = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(0));
    blockers.forEach(b => grid[b.r][b.c] = -1);
    placedPieces.forEach(p => {
      p.shape.forEach((row, r) => {
        row.forEach((cell, c) => {
          if (cell === 1) grid[p.row + r][p.col + c] = 1;
        });
      });
    });

    // 2. Identify remaining pieces
    const placedIds = placedPieces.map(p => p.id);
    const remainingPieces = allPieces.filter(p => !placedIds.includes(p.id));

    // 3. Try to solve the board from current state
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

    const pieceRotations = remainingPieces.map(p => getUniqueRotations(p.shape));
    const solution: {id: string, r: number, c: number, shape: number[][]}[] = [];

    const solveFromCurrent = (usedMask: number): boolean => {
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

      if (r === -1) return true;

      for (let pIdx = 0; pIdx < remainingPieces.length; pIdx++) {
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

                    if (solveFromCurrent(usedMask | (1 << pIdx))) {
                      solution.push({ id: remainingPieces[pIdx].id, r: startR, c: startC, shape });
                      return true;
                    }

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

    if (solveFromCurrent(0)) {
      // Found a solution! 
      // We want to find the current piece in the solution if possible, or just the first piece of the solution.
      const pieceInSolution = solution.find(s => s.id === currentPiece.id);
      const target = pieceInSolution || solution[solution.length - 1];

      if (target) {
        const { color, glow } = getPieceStyle(target.id, currentSkin);
        const newPlaced: PlacedPiece = {
          id: target.id,
          shape: target.shape,
          row: target.r,
          col: target.c,
          color,
          glow
        };

        // If the target is the current piece, we can just place it
        if (target.id === currentPiece.id) {
          setPlacedPieces(prev => [...prev, newPlaced]);
          setHints(h => h - 1);
          if (hints === 1) setLastHintTime(Date.now());
          
          const cells: {r: number, c: number}[] = [];
          target.shape.forEach((row, r) => {
            row.forEach((cell, c) => {
              if (cell === 1) cells.push({ r: target.r + r, c: target.c + c });
            });
          });
          setPulseCells(cells);
          setTimeout(() => setPulseCells([]), 1200);
          triggerHaptic([20, 50, 20]);

          const nextIndex = currentPieceIndex + 1;
          if (nextIndex < allPieces.length) {
            setCurrentPieceIndex(nextIndex);
            setCurrentPiece(allPieces[nextIndex]);
          } else {
            setCurrentPiece(null);
          }
        } else {
          // If the target is NOT the current piece, we highlight the spot for the target piece
          const cells: {r: number, c: number}[] = [];
          target.shape.forEach((row, r) => {
            row.forEach((cell, c) => {
              if (cell === 1) cells.push({ r: target.r + r, c: target.c + c });
            });
          });
          setPulseCells(cells);
          setHints(h => h - 1);
          if (hints === 1) setLastHintTime(Date.now());
          triggerHaptic(15);
          setTimeout(() => setPulseCells([]), 3000);
          setHintMessage(t('hintAvailable'));
          setTimeout(() => setHintMessage(null), 3000);
        }
      }
    } else {
      setHintMessage(t('unsolvableState'));
      triggerHaptic(20);
      setTimeout(() => setHintMessage(null), 3000);
    }
  };

  const handleWorkshopClick = (r: number, c: number) => {
    setWorkshopBlockers(prev => {
      const exists = prev.some(b => b.r === r && b.c === c);
      if (exists) {
        return prev.filter(b => !(b.r === r && b.c === c));
      } else {
        if (prev.length >= 4) return prev;
        return [...prev, { r, c }];
      }
    });
    setIsSolvable(null);
  };

  const testWorkshopLevel = () => {
    if (workshopBlockers.length !== 4) return;
    setIsTesting(true);
    setTimeout(() => {
      const solvable = canSolve(workshopBlockers, [...PENTOMINOES, ...SPECIAL_PIECES]);
      setIsSolvable(solvable);
      setIsTesting(false);
    }, 100);
  };

  const handleImportLevel = () => {
    const decoded = decodeLevel(importCode);
    if (decoded) {
      setWorkshopBlockers(decoded);
      setIsSolvable(null);
      setImportCode('');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const lastState = history[history.length - 1];
    setPlacedPieces(lastState.placedPieces);
    setAllPieces(lastState.allPieces);
    setCurrentPieceIndex(lastState.currentPieceIndex);
    setCurrentPiece(lastState.allPieces[lastState.currentPieceIndex]);
    setHistory(h => h.slice(0, -1));
  };

  const handleClear = () => {
    if (placedPieces.length === 0 && allPieces.length === initialPieces.length) return;
    
    triggerHaptic(10);
    setPlacedPieces([]);
    setHistory([]);
    
    // Ensure initialPieces is valid
    let piecesToRestore = initialPieces;
    if (piecesToRestore.length === 0) {
      // Fallback reconstruction if initialPieces is somehow empty
      piecesToRestore = [
        ...placedPieces.map(p => ({ id: p.id, shape: p.shape, color: p.color, glow: p.glow })),
        ...allPieces
      ];
      setInitialPieces(piecesToRestore);
    }
    
    setAllPieces(piecesToRestore);
    setCurrentPieceIndex(0);
    setCurrentPiece(piecesToRestore[0] || null);
  };

  const handleCloseLevel = () => {
    setGameState('MENU');
  };

  const nextTrayPiece = () => {
    const nextIdx = (currentPieceIndex + 1) % allPieces.length;
    setCurrentPieceIndex(nextIdx);
    setCurrentPiece(allPieces[nextIdx]);
  };

  const prevTrayPiece = () => {
    const prevIdx = (currentPieceIndex - 1 + allPieces.length) % allPieces.length;
    setCurrentPieceIndex(prevIdx);
    setCurrentPiece(allPieces[prevIdx]);
  };

  const canPlace = (shape: PieceShape, row: number, col: number) => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c] === 1) {
          const targetR = row + r;
          const targetC = col + c;
          if (targetR < 0 || targetR >= GRID_ROWS || targetC < 0 || targetC >= GRID_COLS) return false;
          if (blockers.some(b => b.r === targetR && b.c === targetC)) return false;
          if (placedPieces.some(p => {
            for (let pr = 0; pr < p.shape.length; pr++) {
              for (let pc = 0; pc < p.shape[pr].length; pc++) {
                if (p.shape[pr][pc] === 1 && p.row + pr === targetR && p.col + pc === targetC) return true;
              }
            }
            return false;
          })) return false;
        }
      }
    }
    return true;
  };

  const placePieceAt = (row: number, col: number) => {
    if (!currentPiece) return;
    if (canPlace(currentPiece.shape, row, col)) {
      const newPlaced = { ...currentPiece, row, col };
      triggerHaptic(10);
      
      // Save full state for robust undo
      setHistory(prev => [...prev, {
        placedPieces: [...placedPieces],
        allPieces: [...allPieces],
        currentPieceIndex: currentPieceIndex
      }]);
      
      const nextPlacedPieces = [...placedPieces, newPlaced];
      setPlacedPieces(nextPlacedPieces);
      
      const { color } = getPieceStyle(currentPiece.id, currentSkin);
      createBurst(row, col, currentPiece.shape, color);

      // Remove the placed piece from the tray pool
      const remainingPieces = allPieces.filter((_, idx) => idx !== currentPieceIndex);
      setAllPieces(remainingPieces);
      
      if (remainingPieces.length > 0) {
        const nextIdx = currentPieceIndex % remainingPieces.length;
        setCurrentPieceIndex(nextIdx);
        setCurrentPiece(remainingPieces[nextIdx]);
      } else {
        setCurrentPiece(null);
        setGameState('GAMEOVER');
        triggerHaptic([50, 30, 50]);
        
        // Confetti effect
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: [currentSkin.primary, '#ffffff', '#000000']
        });
        
        // Save stars and best time
        const stars = getStars(time);
        const currentBest = levelStars[level];
        if (!currentBest || stars > currentBest.stars || (stars === currentBest.stars && time < currentBest.time)) {
          const newStars = { ...levelStars, [level]: { stars, time } };
          setLevelStars(newStars);
          localStorage.setItem('pentomaster_stars', JSON.stringify(newStars));
        }
      }
      setGhostPos(null);
    }
  };

  // --- Drag and Drop Logic ---
  useEffect(() => {
    if (!dragStartPos) return;

    const handleMove = (e: PointerEvent) => {
      if (!dragStartPos || !currentPiece || !gridRef.current) return;
      
      // Only start dragging if moved more than 5px
      const dx = e.clientX - dragStartPos.x;
      const dy = e.clientY - dragStartPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (!isDragging && dist > 5) {
        setIsDragging(true);
        if (pendingPickTimeoutRef.current) {
          clearTimeout(pendingPickTimeoutRef.current);
          pendingPickTimeoutRef.current = null;
        }
        
        // If we were picking it up, officially remove it from grid and set as current
        if (pickingPieceId) {
          const pieceToPick = placedPieces.find(p => p.id === pickingPieceId);
          if (pieceToPick) {
            setCurrentPiece({
              id: pieceToPick.id,
              shape: pieceToPick.shape,
              color: pieceToPick.color,
              glow: pieceToPick.glow
            });
            setPlacedPieces(prev => prev.filter(p => p.id !== pickingPieceId));
          }
          setPickingPieceId(null);
        }
      }
      
      if (isDragging) {
        setDragPos({ x: e.clientX, y: e.clientY });

        // Touch-based shake detection (quick side-to-side)
        const now = Date.now();
        const dt = now - shakeRef.current.lastTime;
        if (dt > 0 && dt < 100) {
          const dxMove = e.clientX - shakeRef.current.lastX;
          const velocity = Math.abs(dxMove) / dt;
          const newDir = Math.sign(dxMove);
          
          if (newDir !== 0 && newDir !== shakeRef.current.direction) {
            if (velocity > 0.8) {
              shakeRef.current.count++;
              if (shakeRef.current.count >= 2) {
                handleFlip();
                shakeRef.current.count = 0;
                triggerHaptic([10, 5, 10]);
              }
            }
          }
          if (newDir !== 0) shakeRef.current.direction = newDir;
        }
        shakeRef.current.lastX = e.clientX;
        shakeRef.current.lastTime = now;
        
        const gridRect = gridRef.current.getBoundingClientRect();
        const cellSize = gridRect.width / GRID_COLS;
        const pieceWidth = cellSize * currentPiece.shape[0].length;
        const pieceHeight = cellSize * currentPiece.shape.length;

        const relativeX = e.clientX - gridRect.left - (dragOffset.x * pieceWidth);
        const relativeY = e.clientY - gridRect.top - (dragOffset.y * pieceHeight);

        const col = Math.round(relativeX / cellSize);
        const row = Math.round(relativeY / cellSize);

        if (canPlace(currentPiece.shape, row, col)) {
          const newPos = { row, col };
          if (!prevGhostPosRef.current || prevGhostPosRef.current.row !== row || prevGhostPosRef.current.col !== col) {
            triggerHaptic(5); // Magnetic snap haptic
            prevGhostPosRef.current = newPos;
          }
          setGhostPos(newPos);
        } else {
          if (prevGhostPosRef.current !== null) {
            prevGhostPosRef.current = null;
          }
          setGhostPos(null);
        }
      }
    };

    const handleUp = (e: PointerEvent) => {
      setDragStartPos(null);
      setPickingPieceId(null);
      if (!isDragging) {
        setIsDragging(false);
        return;
      }

      if (!currentPiece || !gridRef.current) {
        setIsDragging(false);
        return;
      }

      // If it was a right-click or middle-click release, don't place the piece
      if (e.button !== 0) return;

      const gridRect = gridRef.current.getBoundingClientRect();
      const cellSize = gridRect.width / GRID_COLS;
      const pieceWidth = cellSize * currentPiece.shape[0].length;
      const pieceHeight = cellSize * currentPiece.shape.length;

      const relativeX = e.clientX - gridRect.left - (dragOffset.x * pieceWidth);
      const relativeY = e.clientY - gridRect.top - (dragOffset.y * pieceHeight);

      const col = Math.round(relativeX / cellSize);
      const row = Math.round(relativeY / cellSize);

      placePieceAt(row, col);
      setIsDragging(false);
      setGhostPos(null);
    };

    const handleSecondaryDown = (e: PointerEvent) => {
      if (e.button === 2) { // Right click to Flip while dragging
        e.preventDefault();
        handleFlip();
      } else if (e.button === 1) { // Middle click to Rotate while dragging
        e.preventDefault();
        handleRotate();
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointerdown', handleSecondaryDown);
    window.addEventListener('pointercancel', () => setIsDragging(false));

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointerdown', handleSecondaryDown);
      window.removeEventListener('pointercancel', () => { setIsDragging(false); setDragStartPos(null); });
    };
  }, [isDragging, currentPiece, dragOffset, gridRef, canPlace, placePieceAt, dragStartPos]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!currentPiece || gameState !== 'PLAYING') return;
    
    // Right click to Flip in tray
    if (e.button === 2) {
      e.preventDefault();
      handleFlip();
      return;
    }

    // Middle click to Rotate in tray
    if (e.button === 1) {
      e.preventDefault();
      handleRotate();
      return;
    }

    // Double tap/click to rotate in tray - REMOVED as per user request (buttons are enough)
    
    setDragStartPos({ x: e.clientX, y: e.clientY });
    shakeRef.current = { lastX: e.clientX, lastTime: Date.now(), direction: 0, count: 0 };
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    
    // Add vertical offset for mobile to keep piece visible above finger
    const offsetY = e.pointerType === 'touch' ? 0.8 : (e.clientY - rect.top) / rect.height;

    setDragOffset({
      x: (e.clientX - rect.left) / rect.width,
      y: offsetY
    });
    setDragPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div 
      className={cn(
        "fixed inset-0 flex flex-col font-sans select-none transition-colors duration-700 overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]",
        currentSkin.isLight ? "text-slate-900" : "text-white"
      )}
      style={{ backgroundColor: currentSkin.bg }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <CyberBackground skin={currentSkin} />

      <AnimatePresence>
        {isGlitching && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.5, 1, 0] }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[500] pointer-events-none bg-white/10"
            style={{ mixBlendMode: 'overlay' }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {/* Gesture feedback removed as per user request */}
      </AnimatePresence>
      {/* Skin-Specific Background Effects */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {currentSkin.id === 'cyberpunk' && (
          <>
            <div className="absolute inset-0 opacity-20" style={{ 
              backgroundImage: `linear-gradient(${currentSkin.primary}22 1px, transparent 1px), linear-gradient(90deg, ${currentSkin.primary}22 1px, transparent 1px)`,
              backgroundSize: '50px 50px',
              transform: 'perspective(500px) rotateX(60deg) translateY(-100px)',
              transformOrigin: 'top'
            }} />
            <motion.div 
              animate={{ top: ['-10%', '110%'] }}
              transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              className="absolute left-0 right-0 h-[2px] z-10"
              style={{ background: `linear-gradient(90deg, transparent, ${currentSkin.primary}44, transparent)` }}
            />
          </>
        )}
        {currentSkin.id === 'matrix' && (
          <div className="absolute inset-0 opacity-[0.15] flex justify-around">
            {Array.from({ length: 25 }).map((_, i) => (
              <motion.div 
                key={`matrix-line-${i}`}
                initial={{ y: -200 }}
                animate={{ y: '110vh' }}
                transition={{ duration: 3 + Math.random() * 7, repeat: Infinity, ease: 'linear', delay: Math.random() * 5 }}
                className="w-[1px] h-40"
                style={{ background: `linear-gradient(to bottom, transparent, ${currentSkin.primary})` }}
              />
            ))}
          </div>
        )}
        {currentSkin.id === 'vaporwave' && (
          <>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] opacity-30 rounded-t-full" style={{ 
              background: `radial-gradient(circle at bottom, ${currentSkin.primary}, ${currentSkin.secondary}, transparent 70%)`,
              filter: 'blur(120px)'
            }} />
            <div className="absolute inset-0 opacity-10" style={{ 
              backgroundImage: `linear-gradient(${currentSkin.secondary}22 1px, transparent 1px), linear-gradient(90deg, ${currentSkin.secondary}22 1px, transparent 1px)`,
              backgroundSize: '100px 100px',
              transform: 'perspective(1000px) rotateX(75deg)',
              transformOrigin: 'bottom'
            }} />
          </>
        )}
        {currentSkin.id === 'retro' && (
          <>
            <div className="absolute inset-0 pointer-events-none z-[999] opacity-[0.05]" style={{ 
              backgroundImage: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))',
              backgroundSize: '100% 3px, 4px 100%'
            }} />
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `radial-gradient(circle at center, transparent, black)` }} />
          </>
        )}
        {currentSkin.id === 'minimal' && (
          <div className="absolute inset-0 opacity-[0.03]" style={{ 
            backgroundImage: `radial-gradient(${currentSkin.primary} 1px, transparent 1px)`,
            backgroundSize: '30px 30px'
          }} />
        )}
      </div>

      <AnimatePresence>
        {gameState === 'MENU' ? (
          <motion.div 
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "flex-1 flex flex-col items-center p-8 text-center z-20 overflow-y-auto transition-colors duration-500",
              currentSkin.isLight ? "bg-slate-50" : "bg-transparent"
            )}
          >
            <div className="w-full max-w-xs mx-auto py-12 flex flex-col items-center shrink-0">
              <motion.div
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="mb-12 relative w-full"
              >
              <div className="absolute -inset-10 blur-[80px] rounded-full animate-pulse opacity-10" style={{ backgroundColor: currentSkin.primary }} />
              <div 
                className={cn(
                  "inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] uppercase tracking-[0.4em] font-bold mb-6 transition-colors duration-500",
                  currentSkin.isLight ? "bg-white border-slate-200" : "bg-white/5 border-white/10"
                )}
                style={{ color: currentSkin.primary, borderColor: `${currentSkin.primary}44` }}
              >
                <Cpu size={14} className="animate-spin-slow" /> {t('neuralLink')}
              </div>
              <h1 className="text-6xl md:text-8xl font-black italic tracking-tighter uppercase leading-[0.8] mb-4 relative flex flex-col items-center">
                <span className={currentSkin.isLight ? "text-slate-900" : "text-white"}>Pento</span>
                <span 
                  className="text-transparent bg-clip-text drop-shadow-2xl"
                  style={{ backgroundImage: `linear-gradient(to bottom, ${currentSkin.primary}, ${currentSkin.secondary})` }}
                >
                  Master
                </span>
              </h1>
              <div className="h-[2px] w-full mb-4 opacity-30" style={{ background: `linear-gradient(90deg, transparent, ${currentSkin.primary}, transparent)` }} />
              <p className={cn(
                "text-[10px] uppercase tracking-[0.4em] font-light transition-colors duration-500",
                currentSkin.isLight ? "text-slate-400" : "text-white/40"
              )}>{t('advancedSpatial')}</p>
            </motion.div>
          </div>

            <div className="flex flex-col gap-4 w-full max-w-[280px]">
              {(() => {
                const savedState = loadGameState();
                if (savedState) {
                  return (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => initLevel(true)}
                      className={cn(
                        "group relative w-full py-5 px-6 backdrop-blur-md font-black uppercase tracking-[0.2em] text-xs flex items-center justify-center gap-4 overflow-hidden rounded-2xl border transition-all",
                        currentSkin.isLight ? "bg-white border-slate-200 shadow-xl" : "bg-white/5 border-white/10"
                      )}
                      style={{ 
                        borderColor: `${currentSkin.primary}66`,
                        backgroundColor: currentSkin.isLight ? 'white' : `${currentSkin.primary}11`,
                        color: currentSkin.primary,
                        boxShadow: currentSkin.isLight ? `0 10px 30px ${currentSkin.primary}11` : `0 0 20px ${currentSkin.primary}22`
                      }}
                    >
                      <motion.div 
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        initial={{ x: '-100%' }}
                        animate={{ x: '100%' }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear", repeatDelay: 1 }}
                        style={{ 
                          background: `linear-gradient(90deg, transparent, ${currentSkin.primary}33, transparent)`
                        }}
                      />
                      <span className="relative z-10 text-center">
                        {t('resumeSession')} (S.{savedState.level})
                      </span>
                    </motion.button>
                  );
                }
                return (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => initLevel()}
                    className={cn(
                      "group relative w-full py-5 px-6 backdrop-blur-md font-black uppercase tracking-[0.3em] text-xs flex items-center justify-center gap-4 overflow-hidden rounded-2xl border transition-all",
                      currentSkin.isLight ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-lg" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                    )}
                  >
                    <Play size={18} fill="currentColor" />
                    {t('newProtocol')}
                  </motion.button>
                );
              })()}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setWorkshopBlockers([]);
                  setIsSolvable(null);
                  setGameState('WORKSHOP');
                }}
                className={cn(
                  "group relative w-full py-5 px-6 backdrop-blur-md font-black uppercase tracking-[0.3em] text-xs flex items-center justify-center gap-4 overflow-hidden rounded-2xl border transition-all",
                  currentSkin.isLight ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-lg" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                )}
              >
                <LayoutGrid size={18} />
                {t('workshop')}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowSettings(true)}
                className={cn(
                  "group relative w-full py-5 px-6 backdrop-blur-md font-black uppercase tracking-[0.3em] text-xs flex items-center justify-center gap-4 overflow-hidden rounded-2xl border transition-all",
                  currentSkin.isLight ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-lg" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                )}
              >
                <Settings size={18} />
                {t('systemConfig')}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowTutorialModal(true)}
                className={cn(
                  "group relative w-full py-5 px-6 backdrop-blur-md font-black uppercase tracking-[0.3em] text-xs flex items-center justify-center gap-4 overflow-hidden rounded-2xl border transition-all",
                  currentSkin.isLight ? "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 shadow-lg" : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                )}
              >
                <CircleHelp size={18} className={currentSkin.isLight ? "text-slate-400" : "text-white/60"} />
                {t('tutorial')}
              </motion.button>
            </div>

            <div className={cn(
              "mt-12 grid grid-cols-2 gap-12 transition-colors duration-500",
              currentSkin.isLight ? "text-slate-300" : "text-white/30"
            )}>
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowSkinsModal(true)}
                className="flex flex-col items-center gap-3 group"
              >
                <div className={cn(
                  "p-3 rounded-xl border transition-colors",
                  currentSkin.isLight ? "bg-white border-slate-200 group-hover:border-fuchsia-500/50 shadow-md" : "bg-white/5 border-white/10 group-hover:border-fuchsia-500/50"
                )}>
                  <Palette size={28} />
                </div>
                <span className="text-[9px] uppercase tracking-[0.2em] font-bold">{t('skins')}</span>
              </motion.button>
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowLevelsModal(true)}
                className="flex flex-col items-center gap-3 group"
              >
                <div className={cn(
                  "p-3 rounded-xl border transition-colors",
                  currentSkin.isLight ? "bg-white border-slate-200 group-hover:border-blue-500/50 shadow-md" : "bg-white/5 border-white/10 group-hover:border-blue-500/50"
                )}>
                  <Trophy size={28} />
                </div>
                <span className="text-[9px] uppercase tracking-[0.2em] font-bold">{t('ranked')}</span>
              </motion.button>
            </div>
          </motion.div>
        ) : gameState === 'WORKSHOP' ? (
          <motion.div 
            key="workshop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center p-4 z-20 overflow-y-auto"
          >
            <div className="w-full max-w-md flex flex-col items-center gap-6 py-8 shrink-0">
              <div className="flex items-center justify-between w-full mb-2">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setGameState('MENU')}
                  className={cn(
                    "p-2 rounded-xl transition-colors",
                    currentSkin.isLight ? "bg-black/5 border border-black/10 text-slate-400 hover:text-slate-900" : "bg-white/5 border border-white/10 text-white/60 hover:text-white"
                  )}
                >
                  <ChevronLeft size={24} />
                </motion.button>
                <h2 className={cn(
                  "text-2xl font-black italic tracking-tighter uppercase",
                  currentSkin.isLight ? "text-slate-900" : "text-white"
                )}>{t('workshop')}</h2>
                <div className="flex items-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setShowImportModal(true)}
                    className={cn(
                      "p-2 rounded-xl transition-colors",
                      currentSkin.isLight ? "bg-black/5 border border-black/10 text-slate-400 hover:text-slate-900" : "bg-white/5 border border-white/10 text-white/60 hover:text-white"
                    )}
                    title={t('importLevel')}
                  >
                    <ClipboardPaste size={20} />
                  </motion.button>
                  {isSolvable && (
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        copyToClipboard(encodeLevel(workshopBlockers));
                      }}
                      className={cn(
                        "p-2 rounded-xl transition-colors relative",
                        currentSkin.isLight ? "bg-black/5 border border-black/10 text-slate-400 hover:text-slate-900" : "bg-white/5 border border-white/10 text-white/60 hover:text-white"
                      )}
                      title={t('copyCode')}
                    >
                      <Copy size={20} />
                      <AnimatePresence>
                        {showCopied && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className={cn(
                              "absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 text-[8px] font-bold rounded uppercase tracking-tighter whitespace-nowrap",
                              currentSkin.isLight ? "bg-slate-900 text-white" : "bg-white text-black"
                            )}
                          >
                            {t('copied')}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  )}
                </div>
              </div>

              <div className={cn(
                "text-[10px] uppercase tracking-[0.3em] font-bold mb-2",
                currentSkin.isLight ? "text-slate-400" : "text-white/40"
              )}>
                {t('placingBlockers')} ({workshopBlockers.length}/4)
              </div>

              <div 
                className={cn(
                  "relative backdrop-blur-xl border-2 rounded-[2rem] overflow-hidden shadow-2xl",
                  currentSkin.isLight ? "bg-white/40 border-black/5" : "bg-black/40 border-white/10"
                )}
                style={{ 
                  width: 'min(90vw, 320px)',
                  aspectRatio: `${GRID_COLS} / ${GRID_ROWS}`,
                  borderColor: currentSkin.isLight ? `${currentSkin.primary}22` : `${currentSkin.primary}33`
                }}
              >
                <div 
                  className="absolute inset-0 grid"
                  style={{
                    gridTemplateRows: `repeat(${GRID_ROWS}, 1fr)`,
                    gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
                  }}
                >
                  {Array.from({ length: GRID_ROWS * GRID_COLS }).map((_, i) => {
                    const r = Math.floor(i / GRID_COLS);
                    const c = i % GRID_COLS;
                    const isBlocker = workshopBlockers.some(b => b.r === r && b.c === c);
                    return (
                      <div 
                        key={`workshop-cell-${i}`}
                        onClick={() => handleWorkshopClick(r, c)}
                        className="border-[0.5px] flex items-center justify-center cursor-pointer transition-colors"
                        style={{ 
                          borderColor: `${currentSkin.primary}26`,
                          backgroundColor: isBlocker ? `${currentSkin.primary}0D` : 'transparent'
                        }}
                      >
                        {isBlocker && (
                          <div className="w-full h-full">
                            <ThematicBlocker 
                              color={currentSkin.primary} 
                              isLight={currentSkin.isLight} 
                              skinId={currentSkin.id}
                              skin={currentSkin}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2 w-full">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  disabled={(workshopBlockers.length !== 4 && !isSolvable) || isTesting}
                  onClick={() => isSolvable ? initLevel(false, workshopBlockers) : testWorkshopLevel()}
                  className={cn(
                    "w-full py-4 px-6 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] border transition-all flex items-center justify-center gap-2",
                    isSolvable 
                      ? (currentSkin.isLight ? 'bg-green-500/10 border-green-500/30 text-green-600 hover:bg-green-500/20' : 'bg-green-500/20 border-green-500/50 text-green-400 hover:bg-green-500/30')
                      : workshopBlockers.length === 4 
                        ? (currentSkin.isLight ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800' : 'bg-white/10 border-white/20 text-white hover:bg-white/20')
                        : (currentSkin.isLight ? 'bg-slate-100 border-slate-200 text-slate-400' : 'bg-white/5 border-white/5 text-white/20')
                  )}
                >
                  {isTesting ? <Cpu size={14} className="animate-spin" /> : isSolvable ? <Play size={14} fill="currentColor" /> : <Zap size={14} />}
                  {isTesting ? t('testing') || '...' : isSolvable ? t('playLevel') : workshopBlockers.length < 4 ? t('placingBlockers') : t('testLevel')}
                </motion.button>

                {isSolvable === false && (
                  <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-center py-2 rounded-xl text-red-400 bg-red-400/5">
                    {t('unsolvable')}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col z-20"
          >
            {/* Header */}
            <header className={cn(
              "backdrop-blur-xl border-b px-6 py-4 flex items-center justify-between relative overflow-hidden transition-colors duration-500",
              currentSkin.isLight ? "bg-white/80 border-slate-200" : "bg-black/40 border-white/5"
            )}>
              <div className="absolute bottom-0 left-0 h-[1px] w-full opacity-30" style={{ backgroundColor: currentSkin.primary }} />
              
              <div className="flex flex-col">
                <div className="flex items-center gap-2 mb-0.5">
                  <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: currentSkin.primary, boxShadow: `0 0 8px ${currentSkin.primary}` }} />
                  <span className="text-[9px] uppercase font-black tracking-[0.4em]" style={{ color: currentSkin.primary }}>{t('sector')} {level.toString().padStart(2, '0')}</span>
                </div>
                <div className={cn(
                  "flex items-center gap-2 font-mono font-black text-xl tracking-tighter transition-colors duration-500",
                  currentSkin.isLight ? "text-slate-900" : "text-white"
                )}>
                  <Timer size={16} style={{ color: currentSkin.primary }} />
                  {formatTime(time)}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <motion.button 
                  whileTap={{ scale: 0.9 }}
                  onClick={() => initLevel()}
                  className={cn(
                    "p-3 rounded-xl border transition-all flex items-center gap-2",
                    currentSkin.isLight ? "bg-slate-100 border-slate-200 text-slate-400 hover:text-red-500" : "bg-white/5 border-white/10 text-white/40 hover:text-red-400"
                  )}
                  style={{ 
                    borderColor: !currentSkin.isLight ? `${currentSkin.primary}44` : undefined,
                    boxShadow: !currentSkin.isLight ? `0 0 15px ${currentSkin.primary}22` : 'none'
                  }}
                >
                  <X size={18} />
                  <span className="text-[9px] uppercase font-black tracking-widest hidden sm:inline">{t('formatSector')}</span>
                </motion.button>

                <motion.button 
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setGameState('MENU')}
                  className={cn(
                    "p-3 rounded-xl border transition-all flex items-center gap-2",
                    currentSkin.isLight ? "bg-slate-100 border-slate-200 text-slate-400 hover:text-slate-900" : "bg-white/5 border-white/10 text-white/40 hover:text-white"
                  )}
                  style={{ 
                    borderColor: !currentSkin.isLight ? `${currentSkin.primary}44` : undefined,
                    boxShadow: !currentSkin.isLight ? `0 0 15px ${currentSkin.primary}22` : 'none'
                  }}
                >
                  <LayoutGrid size={18} />
                  <span className="text-[9px] uppercase font-black tracking-widest hidden sm:inline">{t('menu')}</span>
                </motion.button>
                <motion.button 
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowClearConfirm(true)}
                  className={cn(
                    "p-3 rounded-xl border transition-all",
                    currentSkin.isLight ? "bg-slate-100 border-slate-200 text-slate-400 hover:text-red-500" : "bg-white/5 border-white/10 text-white/40 hover:text-red-400"
                  )}
                  style={{ 
                    borderColor: !currentSkin.isLight ? `${currentSkin.primary}44` : undefined,
                    boxShadow: !currentSkin.isLight ? `0 0 15px ${currentSkin.primary}22` : 'none'
                  }}
                >
                  <Eraser size={18} />
                </motion.button>
              </div>
            </header>

            {/* Main Game Area */}
            <main className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-y-auto">
              <AnimatePresence>
                {hintMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="absolute top-8 left-1/2 -translate-x-1/2 px-6 py-3 rounded-2xl bg-red-500/20 border border-red-500/30 backdrop-blur-xl text-red-200 text-sm font-medium z-50 shadow-2xl shadow-red-500/20 text-center"
                  >
                    {hintMessage}
                  </motion.div>
                )}
              </AnimatePresence>
              <div 
                ref={gridRef}
                className={cn(
                  "relative border-2 rounded-xl shadow-[0_0_80px_rgba(0,0,0,0.8)] overflow-hidden group touch-none transition-colors duration-500",
                  currentSkin.isLight ? "bg-white border-slate-200" : "bg-[#050508] border-white/10"
                )}
                style={{
                  display: 'grid',
                  gridTemplateRows: `repeat(${GRID_ROWS}, 1fr)`,
                  gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`,
                  width: 'min(90vw, 400px, 60vh)',
                  aspectRatio: `${GRID_COLS} / ${GRID_ROWS}`
                }}
              >
                {/* Grid Lines */}
                {Array.from({ length: GRID_ROWS * GRID_COLS }).map((_, i) => {
                  const r = Math.floor(i / GRID_COLS);
                  const c = i % GRID_COLS;
                  const isUnderGhost = isDragging && currentPiece && ghostPos && 
                    r >= ghostPos.row && r < ghostPos.row + currentPiece.shape.length &&
                    c >= ghostPos.col && c < ghostPos.col + currentPiece.shape[0].length &&
                    currentPiece.shape[r - ghostPos.row][c - ghostPos.col] === 1;
                  
                  const isImpossible = impossibleCells.some(cell => cell.row === r && cell.col === c);
                  const ghostColor = currentPiece ? getPieceStyle(currentPiece.id, currentSkin).color : currentSkin.primary;

                  return (
                    <GridCell 
                      key={`grid-cell-${i}`}
                      r={r}
                      c={c}
                      isUnderGhost={isUnderGhost}
                      isImpossible={isImpossible}
                      currentSkin={currentSkin}
                      ghostColor={ghostColor}
                    />
                  );
                })}

                <ScanlineOverlay skin={currentSkin} />
                <ParticleSystem particles={particles} />

                {/* Ghost Piece (Shadow) */}
                {isDragging && currentPiece && ghostPos && (
                  <motion.div 
                    key="ghost-piece"
                    layoutId="ghost-piece"
                    initial={false}
                    animate={{ 
                      top: `${(ghostPos.row / GRID_ROWS) * 100}%`,
                      left: `${(ghostPos.col / GRID_COLS) * 100}%`,
                      scale: [1.02, 1.05, 1.02],
                      opacity: [0.4, 0.6, 0.4]
                    }}
                    transition={{ 
                      top: { type: "spring", stiffness: 500, damping: 30 },
                      left: { type: "spring", stiffness: 500, damping: 30 },
                      scale: { duration: 2, repeat: Infinity },
                      opacity: { duration: 2, repeat: Infinity }
                    }}
                    className="absolute pointer-events-none z-[10]"
                    style={{
                      width: `${(currentPiece.shape[0].length / GRID_COLS) * 100}%`,
                      height: `${(currentPiece.shape.length / GRID_ROWS) * 100}%`,
                      display: 'grid',
                      gridTemplateRows: `repeat(${currentPiece.shape.length}, 1fr)`,
                      gridTemplateColumns: `repeat(${currentPiece.shape[0].length}, 1fr)`,
                    }}
                  >
                    {currentPiece.shape.map((row, rIdx) => row.map((cell, cIdx) => {
                      const { color } = getPieceStyle(currentPiece.id, currentSkin);
                      return (cell === 1) ? (
                        <div 
                          key={`ghost-${rIdx}-${cIdx}`}
                          className="m-[1.5px] rounded-[6px] transition-all duration-200"
                          style={{
                            backgroundColor: `${color}33`,
                            border: `2px solid ${color}88`,
                            boxShadow: `0 0 15px ${color}44`
                          }}
                        />
                      ) : <div key={`ghost-empty-${rIdx}-${cIdx}`} />;
                    }))}
                  </motion.div>
                )}

                {/* Blockers */}
                {blockers.map((b, i) => (
                  <div 
                    key={`blocker-${i}`}
                    className="absolute"
                    style={{
                      top: `${(b.r / GRID_ROWS) * 100}%`,
                      left: `${(b.c / GRID_COLS) * 100}%`,
                      width: `${(1 / GRID_COLS) * 100}%`,
                      height: `${(1 / GRID_ROWS) * 100}%`,
                      zIndex: 5,
                    }}
                  >
                    <ThematicBlocker 
                      color={currentSkin.secondary} 
                      isLight={currentSkin.isLight} 
                      skinId={currentSkin.id}
                      skin={currentSkin}
                    />
                  </div>
                ))}

                {/* Placed Pieces */}
                {placedPieces.map((p, i) => {
                  const { color, glow } = getPieceStyle(p.id, currentSkin);
                  return (
                    <div 
                      key={`placed-${p.id}-${i}`}
                      onPointerDown={(e) => handlePieceClick(p.id, e)}
                      className="absolute cursor-pointer"
                      style={{
                        top: `${(p.row / GRID_ROWS) * 100}%`,
                        left: `${(p.col / GRID_COLS) * 100}%`,
                        width: `${(p.shape[0].length / GRID_COLS) * 100}%`,
                        height: `${(p.shape.length / GRID_ROWS) * 100}%`,
                        display: 'grid',
                        gridTemplateRows: `repeat(${p.shape.length}, 1fr)`,
                        gridTemplateColumns: `repeat(${p.shape[0].length}, 1fr)`,
                        zIndex: 20,
                        visibility: (pickingPieceId === p.id || (currentPiece && currentPiece.id === p.id)) ? 'hidden' : 'visible',
                        pointerEvents: 'auto'
                      }}
                    >
                      {p.shape.map((row, rIdx) => row.map((cell, cIdx) => (cell === 1) ? (
                        <motion.div 
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          key={`${rIdx}-${cIdx}`}
                          className="m-[1.5px] rounded-[6px] relative overflow-hidden"
                          style={{
                            backgroundColor: color,
                            boxShadow: `0 0 8px ${glow}, inset 0 0 10px rgba(255,255,255,0.3)`, // Lower intensity glow
                            border: '1px solid rgba(255,255,255,0.3)'
                          }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent pointer-events-none" />
                        </motion.div>
                      ) : <div key={`placed-empty-${rIdx}-${cIdx}`} />))}
                    </div>
                  );
                })}

                {pulseCells.length > 0 && <NeuralPulse cells={pulseCells} color={currentSkin.primary} />}
              </div>

              {/* Dragging Overlay */}
              {isDragging && currentPiece && (
                <div 
                  className="fixed pointer-events-none z-[100]"
                  style={{
                    left: dragPos.x - (dragOffset.x * (gridRef.current ? (gridRef.current.clientWidth / GRID_COLS) * currentPiece.shape[0].length : 0)),
                    top: dragPos.y - (dragOffset.y * (gridRef.current ? (gridRef.current.clientWidth / GRID_COLS) * currentPiece.shape.length : 0)),
                    width: gridRef.current ? (gridRef.current.clientWidth / GRID_COLS) * currentPiece.shape[0].length : 0,
                    height: gridRef.current ? (gridRef.current.clientWidth / GRID_COLS) * currentPiece.shape.length : 0,
                    display: 'grid',
                    gridTemplateRows: `repeat(${currentPiece.shape.length}, 1fr)`,
                    gridTemplateColumns: `repeat(${currentPiece.shape[0].length}, 1fr)`,
                    opacity: 0.4,
                    scale: 1.1,
                    filter: `none` // Disable drop-shadow when dragging
                  }}
                >
                  {currentPiece.shape.map((row, rIdx) => row.map((cell, cIdx) => {
                    const { color } = getPieceStyle(currentPiece.id, currentSkin);
                    return (
                      <div 
                        key={`drag-${rIdx}-${cIdx}`}
                        className="m-[1.5px] rounded-[6px] relative overflow-hidden"
                        style={{
                          backgroundColor: (cell === 1) ? color : 'transparent',
                          boxShadow: 'none', // Disable glow when dragging
                          border: (cell === 1) ? '2px solid white/40' : 'none'
                        }}
                      >
                        {(cell === 1) && <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent" />}
                      </div>
                    );
                  }))}
                </div>
              )}
            </main>

            {/* Tray Area */}
            <footer className={cn(
              "backdrop-blur-3xl border-t-[0.5px] p-6 pb-24 flex flex-col items-center gap-4 relative shrink-0 transition-all duration-500 overflow-hidden",
              currentSkin.isLight ? "bg-slate-50/90 border-slate-200" : "bg-black/40 border-white/5",
              isDragging && "translate-y-full opacity-0 pointer-events-none"
            )}>
              {/* Tray Background Effects - Matching Board */}
              <div className="absolute inset-0 opacity-50 pointer-events-none">
                <CyberBackground skin={currentSkin} />
              </div>

              <div className="absolute top-0 left-0 h-[1px] w-full opacity-30" style={{ background: `linear-gradient(90deg, transparent, ${currentSkin.primary}, transparent)` }} />
              
              {/* Main Row: Flip/Undo, Tray, Rotate/Hint */}
              <div className="flex items-center justify-center w-full max-w-3xl gap-2 sm:gap-12 px-4 relative z-10">
                {/* Left: Undo & Flip */}
                <div className="flex flex-col items-center gap-4 shrink-0">
                  <div className="flex flex-col items-center gap-1">
                    <motion.button 
                      whileTap={{ scale: 0.9 }}
                      onClick={handleUndo}
                      className={cn(
                        "w-10 h-10 border rounded-xl flex items-center justify-center transition-all shadow-lg",
                        currentSkin.isLight ? "bg-white border-slate-200 hover:bg-slate-50" : "bg-white/10 border-white/20 hover:bg-white/20"
                      )}
                      style={{ 
                        borderColor: `${currentSkin.primary}44`,
                        boxShadow: !currentSkin.isLight ? `0 0 15px ${currentSkin.primary}33` : 'none'
                      }}
                    >
                      <Undo2 size={18} style={{ color: currentSkin.primary }} />
                    </motion.button>
                    <span className="text-[6px] font-bold opacity-60 tracking-wider uppercase" style={{ color: currentSkin.primary }}>{t('undo')}</span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <motion.button 
                      whileTap={{ scale: 0.85, x: -4, boxShadow: `0 0 25px ${currentSkin.secondary}88` }}
                      onClick={handleFlip}
                      className={cn(
                        "w-16 h-16 border rounded-2xl flex items-center justify-center transition-all shadow-xl",
                        currentSkin.isLight ? "bg-white border-slate-200 hover:bg-slate-50" : "bg-white/10 border-white/20 hover:bg-white/20"
                      )}
                      style={{ 
                        borderColor: `${currentSkin.secondary}66`,
                        boxShadow: !currentSkin.isLight ? `0 0 20px ${currentSkin.secondary}44` : 'none'
                      }}
                    >
                      <FlipHorizontal size={28} style={{ color: currentSkin.secondary }} />
                    </motion.button>
                    <span className="text-[8px] font-black opacity-60 tracking-widest uppercase" style={{ color: currentSkin.secondary }}>{t('flip')}</span>
                  </div>
                </div>

                {/* Center: Piece Tray - Single Piece Navigation */}
                <div className="flex flex-col items-center gap-2 relative">
                  <div className="flex items-center gap-2 sm:gap-6">
                    {/* External Navigation Arrows */}
                    <motion.button 
                      whileTap={{ scale: 0.8, x: -4 }}
                      onClick={handlePrevPiece}
                      className={cn(
                        "p-1 transition-all",
                        currentSkin.isLight ? "text-slate-400 hover:text-slate-600" : "text-white/40 hover:text-white"
                      )}
                      style={{ filter: !currentSkin.isLight ? `drop-shadow(0 0 8px ${currentSkin.primary}44)` : 'none' }}
                    >
                      <ChevronLeft size={24} />
                    </motion.button>

                    <div className={cn(
                      "w-32 h-32 sm:w-40 sm:h-40 rounded-[2rem] border-2 flex items-center justify-center relative transition-all shadow-inner overflow-hidden group/tray",
                      currentSkin.isLight ? "bg-white border-slate-200" : "bg-black/40 border-white/10"
                    )}
                    style={{ 
                      borderColor: currentPiece ? getPieceStyle(currentPiece.id, currentSkin).color + '44' : 'transparent',
                      boxShadow: currentPiece && !currentSkin.isLight ? `0 0 30px ${getPieceStyle(currentPiece.id, currentSkin).color}22` : 'none'
                    }}
                    >
                      {/* Visor Effect */}
                      {!currentSkin.isLight && (
                        <div className="absolute inset-0 pointer-events-none overflow-hidden">
                          <div className="absolute top-0 left-0 w-full h-1/4 bg-gradient-to-b from-white/5 to-transparent" />
                          <div className="absolute bottom-0 left-0 w-full h-1/4 bg-gradient-to-t from-white/5 to-transparent" />
                          <motion.div 
                            animate={{ x: ['-100%', '200%'] }}
                            transition={{ duration: 3, repeat: Infinity, ease: "linear", repeatDelay: 5 }}
                            className="absolute top-0 left-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/5 to-transparent -skew-x-12"
                          />
                        </div>
                      )}

                      {currentPiece && (
                        <>
                          {/* Piece ID Label */}
                          <div className={cn(
                            "absolute top-5 left-7 text-[10px] font-black uppercase tracking-tighter opacity-30",
                            currentSkin.isLight ? "text-black" : "text-white"
                          )}>
                            {currentPiece.id}
                          </div>

                          <motion.div
                            key={`tray-piece-${currentPiece.id}`}
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            onPointerDown={onPointerDown}
                            className={cn(
                              "cursor-grab active:cursor-grabbing touch-none p-4",
                              placedPieces.some(p => p.id === currentPiece.id) && "opacity-10 grayscale pointer-events-none"
                            )}
                          >
                            <div 
                              className="grid gap-[1px]"
                              style={{
                                gridTemplateRows: `repeat(${currentPiece.shape.length}, 1fr)`,
                                gridTemplateColumns: `repeat(${currentPiece.shape[0].length}, 1fr)`,
                                width: `${currentPiece.shape[0].length * (window.innerWidth < 640 ? 18 : 22)}px`,
                                height: `${currentPiece.shape.length * (window.innerWidth < 640 ? 18 : 22)}px`,
                              }}
                            >
                              {currentPiece.shape.map((row, rIdx) => row.map((cell, cIdx) => {
                                const { color, glow } = getPieceStyle(currentPiece.id, currentSkin);
                                const glowIntensity = currentSkin.glowIntensity || 1;
                                return (
                                  <div 
                                    key={`${rIdx}-${cIdx}`}
                                    className="rounded-[4px]"
                                    style={{
                                      backgroundColor: cell === 1 ? color : 'transparent',
                                      boxShadow: (cell === 1 && !currentSkin.isLight) ? `0 0 ${12 * glowIntensity}px ${glow}` : 'none',
                                      opacity: cell === 1 ? 1 : 0,
                                      border: cell === 1 && !currentSkin.isLight ? `1px solid ${color}44` : 'none'
                                    }}
                                  />
                                );
                              }))}
                            </div>
                          </motion.div>
                        </>
                      )}
                    </div>

                    <motion.button 
                      whileTap={{ scale: 0.8, x: 4 }}
                      onClick={handleNextPiece}
                      className={cn(
                        "p-1 transition-all",
                        currentSkin.isLight ? "text-slate-400 hover:text-slate-600" : "text-white/40 hover:text-white"
                      )}
                      style={{ filter: !currentSkin.isLight ? `drop-shadow(0 0 8px ${currentSkin.primary}44)` : 'none' }}
                    >
                      <ChevronRight size={24} />
                    </motion.button>
                  </div>
                </div>

                {/* Right: Hint & Rotate */}
                <div className="flex flex-col items-center gap-4 shrink-0">
                  {/* Hint (Pista) */}
                  <div className="flex flex-col items-center gap-1">
                    <motion.button 
                      whileTap={{ scale: 0.9 }}
                      disabled={hints <= 0}
                      onClick={handleUseHint}
                      className={cn(
                        "w-10 h-10 border rounded-xl flex flex-col items-center justify-center transition-all shadow-lg relative overflow-hidden",
                        hints > 0 
                          ? (currentSkin.isLight ? "bg-white border-slate-200 hover:bg-slate-50" : "bg-white/10 border-white/20 hover:bg-white/20")
                          : (currentSkin.isLight ? "bg-slate-50 border-slate-100 opacity-50" : "bg-white/5 border-white/5 opacity-50 cursor-not-allowed")
                      )}
                      style={{ 
                        borderColor: hints > 0 ? `${currentSkin.primary}44` : 'transparent',
                        boxShadow: hints > 0 ? `0 0 15px ${currentSkin.primary}33` : 'none'
                      }}
                    >
                      <div className="relative z-10 flex flex-col items-center">
                        <motion.div
                          animate={hints > 0 ? {
                            filter: [`drop-shadow(0 0 2px ${currentSkin.primary})`, `drop-shadow(0 0 8px ${currentSkin.primary})`, `drop-shadow(0 0 2px ${currentSkin.primary})`],
                          } : {}}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Lightbulb size={16} style={{ color: hints > 0 ? currentSkin.primary : (currentSkin.isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)') }} />
                        </motion.div>
                        <span className="text-[7px] font-black mt-0.5" style={{ color: hints > 0 ? (currentSkin.isLight ? 'black' : 'white') : (currentSkin.isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)') }}>{hints}</span>
                      </div>
                    </motion.button>
                    <span className="text-[6px] font-bold opacity-60 tracking-wider uppercase" style={{ color: hints > 0 ? currentSkin.primary : (currentSkin.isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)') }}>
                      {hints > 0 ? t('hint') : t('recharging')}
                    </span>
                  </div>

                  {/* Rotate */}
                  <div className="flex flex-col items-center gap-1">
                    <motion.button 
                      whileTap={{ scale: 0.85, rotate: 90, boxShadow: `0 0 25px ${currentSkin.primary}88` }}
                      onClick={handleRotate}
                      className={cn(
                        "w-16 h-16 border rounded-2xl flex items-center justify-center transition-all shadow-xl",
                        currentSkin.isLight ? "bg-white border-slate-200 hover:bg-slate-50" : "bg-white/10 border-white/20 hover:bg-white/20"
                      )}
                      style={{ 
                        borderColor: `${currentSkin.primary}66`,
                        boxShadow: !currentSkin.isLight ? `0 0 20px ${currentSkin.primary}44` : 'none'
                      }}
                    >
                      <RotateCw size={28} style={{ color: currentSkin.primary }} />
                    </motion.button>
                    <span className="text-[8px] font-black opacity-60 tracking-widest uppercase" style={{ color: currentSkin.primary }}>{t('rotate')}</span>
                  </div>
                </div>
              </div>

              {/* Bottom: Piece List (All 15) */}
              <div className={cn(
                "w-full max-w-md h-12 rounded-xl border flex items-center gap-2 px-3 overflow-x-auto no-scrollbar transition-all",
                currentSkin.isLight ? "bg-white/50 border-slate-200" : "bg-black/20 border-white/5"
              )}>
                {allPieces.map((piece, idx) => {
                  const isSelected = idx === currentPieceIndex;
                  const isPlaced = placedPieces.some(p => p.id === piece.id);
                  const { color } = getPieceStyle(piece.id, currentSkin);
                  
                  return (
                    <motion.button
                      key={`list-piece-${piece.id}-${idx}`}
                      onClick={() => {
                        setCurrentPieceIndex(idx);
                        setCurrentPiece(piece);
                        triggerHaptic(5);
                      }}
                      className={cn(
                        "shrink-0 w-8 h-8 rounded-lg border transition-all flex items-center justify-center relative",
                        isSelected ? "border-white/40 scale-110 z-10" : "border-transparent opacity-40 hover:opacity-100",
                        isPlaced && "opacity-10 grayscale"
                      )}
                      style={{ 
                        backgroundColor: isSelected ? `${color}33` : 'transparent',
                        borderColor: isSelected ? color : 'transparent'
                      }}
                    >
                      <div 
                        className="grid gap-[0.5px]"
                        style={{
                          gridTemplateRows: `repeat(${piece.shape.length}, 1fr)`,
                          gridTemplateColumns: `repeat(${piece.shape[0].length}, 1fr)`,
                          width: `${piece.shape[0].length * 3}px`,
                          height: `${piece.shape.length * 3}px`,
                        }}
                      >
                        {piece.shape.map((row, rIdx) => row.map((cell, cIdx) => (
                          <div 
                            key={`${rIdx}-${cIdx}`}
                            className="rounded-[0.5px]"
                            style={{
                              backgroundColor: cell === 1 ? color : 'transparent',
                              opacity: cell === 1 ? 1 : 0
                            }}
                          />
                        )))}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex items-center gap-4">
                <span className={cn(
                  "text-[8px] font-black uppercase tracking-[0.3em]",
                  currentSkin.isLight ? "text-slate-400" : "text-white/30"
                )}>
                  {currentPieceIndex + 1} / {allPieces.length} {t('nodesActive')}
                </span>
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Victory Modal */}
      <AnimatePresence>
        {gameState === 'GAMEOVER' && (
          <>
            <VictoryParticles color={currentSkin.primary} />
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn(
                "fixed inset-0 backdrop-blur-2xl flex flex-col items-center p-6 z-[200] overflow-y-auto",
                currentSkin.isLight ? "bg-white/80" : "bg-black/90"
              )}
            >
            <motion.div 
              initial={{ scale: 0.9, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-xs text-center relative overflow-hidden my-auto shrink-0",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <div className="absolute top-0 left-0 w-full h-1" style={{ backgroundColor: currentSkin.primary }} />
              
              <div className={cn(
                "w-20 h-20 border rounded-full flex items-center justify-center mx-auto mb-8 relative",
                currentSkin.isLight ? "bg-black/5 border-black/10" : "bg-white/5 border-white/10"
              )}>
                <Trophy size={40} style={{ color: currentSkin.primary }} />
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                  className={cn(
                    "absolute inset-[-4px] border border-dashed rounded-full",
                    currentSkin.isLight ? "border-black/20" : "border-white/20"
                  )}
                />
              </div>

              <h2 className={cn(
                "text-4xl font-black mb-2 uppercase italic tracking-tighter",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                {level === 20 ? t('victory') : t('syncComplete')}
              </h2>
              <p className={cn(
                "mb-8 text-[8px] uppercase tracking-[0.4em] font-bold",
                currentSkin.isLight ? "text-black/30" : "text-white/30"
              )}>
                {level === 20 ? t('infiniteMode') : t('neuralSector', { n: level })}
              </p>

              <div className={cn(
                "border rounded-3xl p-6 mb-8",
                currentSkin.isLight ? "bg-black/5 border-black/10" : "bg-white/5 border-white/10"
              )}>
                <div className={cn(
                  "text-3xl font-mono font-black mb-6 tracking-tighter",
                  currentSkin.isLight ? "text-black" : "text-white"
                )}>{formatTime(time)}</div>
                
                <div className="flex justify-center gap-3">
                  {[1, 2, 3].map(i => (
                    <motion.div
                      key={`victory-star-${i}`}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.5 + i * 0.1 }}
                    >
                      <Star 
                        size={32} 
                        fill={i <= getStars(time) ? currentSkin.primary : "none"} 
                        style={{ color: i <= getStars(time) ? currentSkin.primary : (currentSkin.isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.05)") }}
                      />
                    </motion.div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <motion.button 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setLevel(l => l + 1);
                    initLevel();
                  }}
                  className={cn(
                    "w-full py-5 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 transition-all",
                    currentSkin.isLight 
                      ? "bg-black text-white shadow-xl" 
                      : "bg-white/10 text-white border border-white/20 hover:bg-white/20"
                  )}
                >
                  <span className="truncate">{t('nextProtocol')}</span>
                  <ChevronRight size={20} className="shrink-0" />
                </motion.button>

                <motion.button 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setGameState('MENU')}
                  className={cn(
                    "w-full py-5 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 transition-all",
                    currentSkin.isLight 
                      ? "bg-black/5 text-black/60 border border-black/10 hover:bg-black/10" 
                      : "bg-white/5 text-white/60 border border-white/10 hover:bg-white/10"
                  )}
                >
                  {t('backToMenu')}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Clear Board Confirmation Modal */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[400]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[2.5rem] p-8 w-full max-w-xs text-center",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <div className={cn(
                "w-16 h-16 rounded-full border flex items-center justify-center mx-auto mb-6",
                currentSkin.isLight ? "bg-red-500/10 border-red-500/20" : "bg-red-500/20 border-red-500/40"
              )}>
                <Eraser size={32} className={currentSkin.isLight ? "text-red-600" : "text-red-400"} />
              </div>
              <h3 className={cn(
                "text-lg font-black mb-2 uppercase tracking-tighter",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                {t('clearBoard')}
              </h3>
              <p className={cn(
                "text-sm mb-8 leading-relaxed",
                currentSkin.isLight ? "text-black/60" : "text-white/60"
              )}>
                {t('confirmClear')}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    handleClear();
                    setShowClearConfirm(false);
                  }}
                  className="py-4 rounded-2xl bg-red-500 text-white font-black uppercase tracking-widest text-xs shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                >
                  <Check size={16} className="mx-auto" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowClearConfirm(false)}
                  className={cn(
                    "py-4 rounded-2xl font-black uppercase tracking-widest text-xs border transition-all",
                    currentSkin.isLight ? "bg-black/5 text-black border-black/10" : "bg-white/10 text-white border-white/10"
                  )}
                >
                  <X size={16} className="mx-auto" />
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[300]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-sm relative max-h-[90vh] overflow-y-auto shrink-0",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <h2 className={cn(
                "text-2xl font-black mb-8 uppercase italic tracking-tighter flex items-center gap-3",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                <Settings size={24} className="text-fuchsia-500" /> {t('systemConfig')}
              </h2>

              <div className="space-y-8">
                {/* Language */}
                <div className="space-y-4">
                  <div className={cn("text-[10px] uppercase font-black tracking-widest", currentSkin.isLight ? "text-slate-400" : "text-white/40")}>{t('language')}</div>
                  <div className="grid grid-cols-5 gap-2">
                    {Object.values(LANGUAGES).map(lang => (
                      <button
                        key={lang.id}
                        onClick={() => setCurrentLang(lang.id)}
                        className={cn(
                          "flex flex-col items-center justify-center p-3 rounded-xl border transition-all",
                          currentLang === lang.id 
                            ? (currentSkin.isLight ? "bg-slate-100 border-slate-400 shadow-sm" : "bg-white/10 border-white/40")
                            : (currentSkin.isLight ? "bg-white border-slate-200" : "bg-white/5 border-white/5")
                        )}
                      >
                        <span className="text-xl mb-1">{lang.flag}</span>
                        <span className={cn("text-[8px] font-bold uppercase", currentSkin.isLight ? "text-slate-600" : "text-white/60")}>{lang.id}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Volume */}
                <div className="space-y-4">
                  <div className={cn("flex items-center justify-between text-[10px] uppercase font-black tracking-widest", currentSkin.isLight ? "text-slate-400" : "text-white/40")}>
                    <span>{t('audioOutput')}</span>
                    <span>{volume}%</span>
                  </div>
                  <div className="flex items-center gap-4">
                    {volume === 0 ? <VolumeX size={18} className={currentSkin.isLight ? "text-slate-600" : "text-white"} /> : <Volume2 size={18} className={currentSkin.isLight ? "text-slate-600" : "text-white"} />}
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={volume} 
                      onChange={(e) => setVolume(parseInt(e.target.value))}
                      className={cn(
                        "flex-1 h-1 rounded-full appearance-none cursor-pointer",
                        currentSkin.isLight ? "accent-slate-900 bg-slate-200" : "accent-white bg-white/10"
                      )}
                    />
                  </div>
                </div>

                {/* Music */}
                <div className="space-y-4">
                  <div className={cn("text-[10px] uppercase font-black tracking-widest", currentSkin.isLight ? "text-slate-400" : "text-white/40")}>{t('music')}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.values(MUSIC_TRACKS).map(track => (
                      <button
                        key={track.id}
                        onClick={() => setCurrentMusic(track.id)}
                        className={cn(
                          "flex items-center justify-between p-4 rounded-xl border transition-all",
                          currentMusic === track.id 
                            ? (currentSkin.isLight ? "bg-slate-100 border-slate-400 shadow-sm" : "bg-white/10 border-white/40")
                            : (currentSkin.isLight ? "bg-white border-slate-200" : "bg-white/5 border-white/5")
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Music size={14} className={cn(currentMusic === track.id ? 'animate-pulse' : '', currentSkin.isLight ? "text-slate-600" : "text-white")} />
                          <span className={cn("text-[10px] font-bold uppercase tracking-widest", currentSkin.isLight ? "text-slate-600" : "text-white")}>{t(track.name as any)}</span>
                        </div>
                        {currentMusic === track.id && <div className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.5)]" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Vibration */}
                <div className="space-y-4">
                  <div className={cn("text-[10px] uppercase font-black tracking-widest", currentSkin.isLight ? "text-slate-400" : "text-white/40")}>{t('vibration')}</div>
                  <button
                    onClick={() => {
                      setVibrationEnabled(!vibrationEnabled);
                      if (!vibrationEnabled) triggerHaptic(50);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between p-4 rounded-xl border transition-all",
                      vibrationEnabled 
                        ? (currentSkin.isLight ? "bg-slate-100 border-slate-400 shadow-sm" : "bg-white/10 border-white/40")
                        : (currentSkin.isLight ? "bg-white border-slate-200" : "bg-white/5 border-white/5")
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Zap size={14} className={cn(vibrationEnabled ? 'animate-pulse' : '', currentSkin.isLight ? "text-slate-600" : "text-white")} />
                      <span className={cn("text-[10px] font-bold uppercase tracking-widest", currentSkin.isLight ? "text-slate-600" : "text-white")}>{t('vibration')}</span>
                    </div>
                    <div className={cn("w-8 h-4 rounded-full relative transition-colors", vibrationEnabled ? (currentSkin.isLight ? "bg-slate-300" : "bg-white/40") : (currentSkin.isLight ? "bg-slate-100" : "bg-white/10"))}>
                      <motion.div 
                        animate={{ x: vibrationEnabled ? 16 : 2 }}
                        className={cn("absolute top-1 w-2 h-2 rounded-full shadow-[0_0_8px_white]", currentSkin.isLight ? "bg-slate-600" : "bg-white")}
                      />
                    </div>
                  </button>
                </div>
              </div>

              <div className="mt-10 space-y-3">
                <motion.button 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowSettings(false)}
                  className={cn(
                    "w-full py-5 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all",
                    currentSkin.isLight ? "bg-slate-900 text-white hover:bg-slate-800" : "bg-white text-black hover:bg-white/90"
                  )}
                >
                  {t('apply')}
                </motion.button>

                <motion.button 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-full py-4 px-6 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-red-500/20 transition-all"
                >
                  <Trash2 size={14} className="inline mr-2 shrink-0" />
                  <span className="truncate">{t('deleteProgress')}</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-3xl flex items-center justify-center p-6 z-[400]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/95"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className={cn(
                "border p-8 rounded-[2.5rem] w-full max-w-xs text-center",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <div className={cn(
                "w-16 h-16 border rounded-full flex items-center justify-center mx-auto mb-6",
                currentSkin.isLight ? "bg-red-500/10 border-red-500/20" : "bg-red-500/20 border-red-500/40"
              )}>
                <Trash2 size={32} className={currentSkin.isLight ? "text-red-600" : "text-red-500"} />
              </div>
              <h3 className={cn(
                "text-xl font-black mb-4 uppercase italic tracking-tighter",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>{t('deleteProgress')}</h3>
              <p className={cn(
                "text-xs mb-8 leading-relaxed",
                currentSkin.isLight ? "text-black/60" : "text-white/40"
              )}>{t('confirmDelete')}</p>
              
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className={cn(
                    "py-4 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest",
                    currentSkin.isLight ? "bg-black/5 text-black/60" : "bg-white/5 text-white/60"
                  )}
                >
                  {t('back')}
                </button>
                <button 
                  onClick={() => {
                    localStorage.clear();
                    window.location.reload();
                  }}
                  className="py-4 px-4 bg-red-500 text-white rounded-xl font-bold text-[10px] uppercase tracking-widest"
                >
                  {t('deleteProgress')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Skins Modal (Neon FX) */}
      <AnimatePresence>
        {showSkinsModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[300]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-sm relative max-h-[90vh] overflow-y-auto shrink-0",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <button 
                onClick={() => setShowSkinsModal(false)}
                className={cn(
                  "absolute top-6 right-6 p-2 transition-colors",
                  currentSkin.isLight ? "text-black/40 hover:text-black" : "text-white/40 hover:text-white"
                )}
              >
                <X size={24} />
              </button>
              <h2 className={cn(
                "text-2xl font-black mb-6 uppercase italic tracking-tighter flex items-center gap-3",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                <Zap size={24} className="text-fuchsia-500" /> {t('neonFx')}
              </h2>

              <div className="grid grid-cols-2 gap-2">
                {Object.values(SKINS).map(skin => (
                  <button
                    key={skin.id}
                    onClick={() => setCurrentSkin(skin)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all",
                      currentSkin.id === skin.id 
                        ? (currentSkin.isLight ? "bg-slate-100 border-slate-400 shadow-md" : "bg-white/10 border-white/40")
                        : (currentSkin.isLight ? "bg-white border-slate-200" : "bg-white/5 border-white/5")
                    )}
                  >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center border border-white/10" style={{ backgroundColor: skin.bg }}>
                      <div className="w-5 h-5 rounded-full" style={{ backgroundColor: skin.primary }} />
                    </div>
                    <div className="flex flex-col items-center">
                      <span className={cn(
                        "text-[10px] font-black uppercase tracking-widest mb-1",
                        currentSkin.isLight ? "text-slate-900" : "text-white"
                      )}>{skin.name}</span>
                      <div className="flex gap-0.5">
                        {skin.palette.slice(0, 4).map((c: string, i: number) => (
                          <div key={`skin-palette-${skin.id}-${i}`} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <motion.button 
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowSkinsModal(false)}
                className={cn(
                  "w-full mt-6 py-4 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all",
                  currentSkin.isLight ? "bg-slate-900 text-white hover:bg-slate-800" : "bg-white text-black hover:bg-white/90"
                )}
              >
                {t('apply')}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Levels Modal (Ranked) */}
      <AnimatePresence>
        {showLevelsModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[300]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-md relative max-h-[90vh] overflow-y-auto shrink-0",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <button 
                onClick={() => setShowLevelsModal(false)}
                className={cn(
                  "absolute top-6 right-6 p-2 transition-colors",
                  currentSkin.isLight ? "text-black/40 hover:text-black" : "text-white/40 hover:text-white"
                )}
              >
                <X size={24} />
              </button>
              <h2 className={cn(
                "text-2xl font-black mb-8 uppercase italic tracking-tighter flex items-center gap-3",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                <Trophy size={24} className="text-blue-500" /> {t('levelSelect')}
              </h2>

              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: Math.max(20, Math.max(...Object.keys(levelStars).map(Number), 0) + 1) }).map((_, i) => {
                  const levelNum = i + 1;
                  const stats = levelStars[levelNum];
                  return (
                    <button
                      key={levelNum}
                      onClick={() => {
                        setLevel(levelNum);
                        initLevel();
                        setShowLevelsModal(false);
                      }}
                      className={cn(
                        "aspect-square flex flex-col items-center justify-center rounded-2xl border transition-all relative group",
                        currentSkin.isLight 
                          ? "bg-black/5 border-black/10 hover:bg-black/10 hover:border-black/20 text-black" 
                          : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20 text-white"
                      )}
                    >
                      <span className="text-lg font-black italic">{levelNum}</span>
                      {stats && (
                        <div className="flex gap-0.5 mt-1">
                          {[1, 2, 3].map(s => (
                            <Star key={`level-star-${levelNum}-${s}`} size={8} fill={s <= stats.stars ? currentSkin.primary : "none"} style={{ color: s <= stats.stars ? currentSkin.primary : "rgba(255,255,255,0.1)" }} />
                          ))}
                        </div>
                      )}
                      {stats && (
                        <div className={cn(
                          "absolute -bottom-10 left-1/2 -translate-x-1/2 backdrop-blur-md px-2 py-1 rounded text-[8px] font-mono opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10",
                          currentSkin.isLight ? "bg-white/80 text-black" : "bg-black/80 text-white"
                        )}>
                          {formatTime(stats.time)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tutorial Modal */}
      <AnimatePresence>
        {showTutorialModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[300]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-sm relative shrink-0 text-center",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <button 
                onClick={() => setShowTutorialModal(false)}
                className={cn(
                  "absolute top-6 right-6 p-2 transition-colors",
                  currentSkin.isLight ? "text-black/40 hover:text-black" : "text-white/40 hover:text-white"
                )}
              >
                <X size={24} />
              </button>
              <div className={cn(
                "w-20 h-20 border rounded-full flex items-center justify-center mx-auto mb-8 relative",
                currentSkin.isLight ? "bg-black/5 border-black/10" : "bg-white/5 border-white/10"
              )}>
                <CircleHelp size={40} className={currentSkin.isLight ? "text-black/80" : "text-white/80"} />
              </div>
              <h2 className={cn(
                "text-2xl font-black mb-4 uppercase italic tracking-tighter",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                {t('howToPlay')}
              </h2>
              <p className={cn(
                "text-sm leading-relaxed mb-6 px-4",
                currentSkin.isLight ? "text-black/60" : "text-white/60"
              )}>
                {t('tutorialText')}
              </p>
              
              <div className={cn(
                "border rounded-2xl p-4 mb-8 space-y-3 text-left",
                currentSkin.isLight ? "bg-black/5 border-black/10" : "bg-white/5 border-white/10"
              )}>
                <div className={cn(
                  "flex items-center gap-3",
                  currentSkin.isLight ? "text-black/80" : "text-white/80"
                )}>
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    currentSkin.isLight ? "bg-black/10" : "bg-white/10"
                  )}>
                    <Hand size={14} className={currentSkin.isLight ? "text-black" : "text-white"} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest">{t('doubleTapToReturn')}</span>
                </div>
                <div className={cn(
                  "flex items-center gap-3",
                  currentSkin.isLight ? "text-black/80" : "text-white/80"
                )}>
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    currentSkin.isLight ? "bg-black/10" : "bg-white/10"
                  )}>
                    <FlipHorizontal size={14} className={currentSkin.isLight ? "text-black" : "text-white"} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest">{t('shakeToFlip')}</span>
                </div>
              </div>

              <motion.button 
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowTutorialModal(false)}
                className={cn(
                  "w-full py-5 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-colors shadow-xl",
                  currentSkin.isLight ? "bg-black text-white" : "bg-white text-black"
                )}
              >
                {t('apply')}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Import Modal */}
      <AnimatePresence>
        {showImportModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={cn(
              "fixed inset-0 backdrop-blur-2xl flex items-center justify-center p-6 z-[400]",
              currentSkin.isLight ? "bg-white/80" : "bg-black/90"
            )}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className={cn(
                "border backdrop-blur-3xl rounded-[3rem] p-10 w-full max-w-sm relative shrink-0",
                currentSkin.isLight ? "bg-white/60 border-black/10" : "bg-black/40 border-white/10"
              )}
            >
              <button 
                onClick={() => setShowImportModal(false)}
                className={cn(
                  "absolute top-6 right-6 p-2 transition-colors",
                  currentSkin.isLight ? "text-black/40 hover:text-black" : "text-white/40 hover:text-white"
                )}
              >
                <X size={24} />
              </button>
              <h2 className={cn(
                "text-2xl font-black mb-8 uppercase italic tracking-tighter flex items-center gap-3",
                currentSkin.isLight ? "text-black" : "text-white"
              )}>
                <ClipboardPaste size={24} /> {t('importLevel')}
              </h2>
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className={cn(
                    "text-[10px] uppercase font-black tracking-widest",
                    currentSkin.isLight ? "text-black/40" : "text-white/40"
                  )}>{t('enterCode')}</div>
                  <input 
                    type="text"
                    value={importCode}
                    onChange={(e) => setImportCode(e.target.value)}
                    placeholder="e.g. 1-2-3-4"
                    className={cn(
                      "w-full border rounded-2xl px-4 py-4 font-mono text-sm outline-none transition-all",
                      currentSkin.isLight 
                        ? "bg-black/5 border-black/10 text-black focus:border-black/30" 
                        : "bg-black/40 border-white/10 text-white focus:border-white/30"
                    )}
                  />
                </div>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    handleImportLevel();
                    setShowImportModal(false);
                  }}
                  className={cn(
                    "w-full py-5 px-6 rounded-2xl font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 transition-all",
                    currentSkin.isLight 
                      ? "bg-black text-white shadow-xl" 
                      : "bg-white/10 text-white border border-white/20 hover:bg-white/20"
                  )}
                >
                  {t('apply')}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

