/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Trophy, 
  Skull, 
  Play, 
  Info, 
  Map as MapIcon, 
  Pickaxe, 
  Zap, 
  Shield, 
  Sword,
  TrendingUp,
  History,
  Building2,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  GameState, 
  Resources, 
  INITIAL_RESOURCES, 
  BuildingType, 
  BUILDING_STATS, 
  Territory, 
  Building 
} from './types';

// Constants
const MAP_SIZE = 5; // 5x5 grid
const TICK_RATE = 3000; // 3 seconds per production tick

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => {
    // Generate initial map
    const initialMap: Territory[] = [];
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const id = `${x}-${y}`;
        let owner: Territory['owner'] = 'neutral';
        let soldiers = Math.floor(Math.random() * 20) + 5;
        let isBase = false;

        if (x === 0 && y === 0) {
          owner = 'player';
          soldiers = 10;
          isBase = true;
        } else if (x === MAP_SIZE - 1 && y === MAP_SIZE - 1) {
          owner = 'enemy_1';
          soldiers = 30;
          isBase = true;
        } else if (x === MAP_SIZE - 1 && y === 0) {
          owner = 'enemy_2';
          soldiers = 25;
          isBase = true;
        }

        initialMap.push({
          id,
          owner,
          soldiers,
          resources: { gold: 50, energy: 10, soldiers: 0 },
          isBase,
          name: isBase ? `Capital ${owner}` : `Territorio ${id}`,
        });
      }
    }

    return {
      resources: INITIAL_RESOURCES,
      buildings: [],
      map: initialMap,
      turn: 1,
      gameStatus: 'playing',
      logs: ['¡Bienvenido a Conquista Total! Tu objetivo es dominar el mapa.'],
    };
  });

  const [selectedTerritory, setSelectedTerritory] = useState<Territory | null>(null);
  const [showTutorial, setShowTutorial] = useState(true);
  const [startTime] = useState(Date.now());

  // Production Logic
  useEffect(() => {
    if (gameState.gameStatus !== 'playing') return;

    const interval = setInterval(() => {
      setGameState(prev => {
        const newResources = { ...prev.resources };
        
        // Base production
        newResources.gold += 10;
        newResources.energy += 5;

        // Building production
        prev.buildings.forEach(b => {
          const stats = BUILDING_STATS[b.type].production;
          if (stats.gold) newResources.gold += stats.gold;
          if (stats.energy) newResources.energy += stats.energy;
          if (stats.soldiers) newResources.soldiers += stats.soldiers;
        });

        // Territory production (only for player owned)
        prev.map.filter(t => t.owner === 'player' && !t.isBase).forEach(() => {
          newResources.gold += 5;
        });

        // AI Logic: Randomly increase enemy soldiers
        const newMap = prev.map.map(t => {
          if (t.owner.startsWith('enemy')) {
            return { ...t, soldiers: t.soldiers + 2 };
          }
          return t;
        });

        // AI Logic: Enemy Attack Chance
        let newLogs = [...prev.logs];
        if (Math.random() > 0.8) {
          const playerTerritories = newMap.filter(t => t.owner === 'player');
          const enemyTerritories = newMap.filter(t => t.owner.startsWith('enemy'));
          
          if (playerTerritories.length > 0 && enemyTerritories.length > 0) {
            const attacker = enemyTerritories[Math.floor(Math.random() * enemyTerritories.length)];
            const target = playerTerritories[Math.floor(Math.random() * playerTerritories.length)];
            
            if (attacker.soldiers > target.soldiers + 5) {
                // Enemy successfully takes territory or weakens it
                const damage = Math.floor(attacker.soldiers * 0.4);
                if (target.isBase) {
                    newResources.soldiers = Math.max(0, newResources.soldiers - damage);
                    newLogs.unshift(`🚨 ¡Alerta! Tu capital ha sido atacada por ${attacker.owner}. Perdiste ${damage} soldados.`);
                } else {
                    // Simple capture logic for simplicity
                    newLogs.unshift(`⚠️ ${attacker.owner} ha capturado tu territorio ${target.id}.`);
                    // This is a bit complex for a simple tick, maybe just reduce player soldiers for now
                }
            }
          }
        }

        return {
          ...prev,
          resources: newResources,
          map: newMap,
          turn: prev.turn + 1,
          logs: newLogs.slice(0, 50),
        };
      });
    }, TICK_RATE);

    return () => clearInterval(interval);
  }, [gameState.gameStatus]);

  // Check Victory/Defeat
  useEffect(() => {
    const playerHasBase = gameState.map.find(t => t.owner === 'player' && t.isBase);
    const enemiesHaveBase = gameState.map.filter(t => t.owner.startsWith('enemy') && t.isBase);

    if (!playerHasBase || (gameState.resources.gold <= 0 && gameState.resources.soldiers <= 0 && gameState.buildings.length === 0)) {
       setGameState(prev => ({ ...prev, gameStatus: 'defeat' }));
    } else if (enemiesHaveBase.length === 0) {
       setGameState(prev => ({ ...prev, gameStatus: 'victory' }));
    }
  }, [gameState.map, gameState.resources]);

  const addLog = (msg: string) => {
    setGameState(prev => ({ ...prev, logs: [msg, ...prev.logs].slice(0, 50) }));
  };

  const build = (type: BuildingType) => {
    const stats = BUILDING_STATS[type];
    if (gameState.resources.gold >= stats.cost.gold && gameState.resources.energy >= stats.cost.energy) {
      setGameState(prev => ({
        ...prev,
        resources: {
          ...prev.resources,
          gold: prev.resources.gold - stats.cost.gold,
          energy: prev.resources.energy - stats.cost.energy,
        },
        buildings: [...prev.buildings, { id: Math.random().toString(), type, level: 1, position: { x: 0, y: 0 } }],
      }));
      addLog(`Construido: ${stats.label}`);
    } else {
      addLog('No tienes suficientes recursos para construir esto.');
    }
  };

  const attack = (targetId: string) => {
    const target = gameState.map.find(t => t.id === targetId);
    if (!target) return;

    if (gameState.resources.soldiers <= 0) {
      addLog('No tienes soldados para atacar.');
      return;
    }

    const playerPower = gameState.resources.soldiers;
    const enemyPower = target.soldiers;

    if (playerPower > enemyPower) {
      const remainingSoldiers = Math.floor((playerPower - enemyPower) * 0.7);
      setGameState(prev => ({
        ...prev,
        resources: { ...prev.resources, soldiers: remainingSoldiers },
        map: prev.map.map(t => t.id === targetId ? { ...t, owner: 'player', soldiers: 5 } : t)
      }));
      addLog(`⚔️ ¡Victoria! Has capturado ${target.name}.`);
    } else {
      setGameState(prev => ({
        ...prev,
        resources: { ...prev.resources, soldiers: 0 }
      }));
      addLog(`💀 ¡Derrota! Tu ejército fue aniquilado en ${target.name}.`);
    }
  };

  const trainSoldiers = () => {
    const cost = 50; // Gold per soldier unit
    if (gameState.resources.gold >= cost) {
        setGameState(prev => ({
            ...prev,
            resources: {
                ...prev.resources,
                gold: prev.resources.gold - cost,
                soldiers: prev.resources.soldiers + 10
            }
        }));
        addLog('Entrenados 10 nuevos soldados.');
    } else {
        addLog('No tienes oro suficiente para entrenar soldados.');
    }
  };

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
  };

  if (gameState.gameStatus !== 'playing') {
    return (
      <div className="min-h-screen bg-[#0c0e12] flex items-center justify-center p-4 text-gray-300 font-sans border-4 border-[#1a1f26]">
        <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-md w-full bg-[#151921] border border-[#1a1f26] rounded-2xl p-8 text-center space-y-6 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
        >
          {gameState.gameStatus === 'victory' ? (
            <>
              <div className="w-20 h-20 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-yellow-500/30">
                <Trophy className="w-12 h-12 text-yellow-500" />
              </div>
              <h1 className="text-4xl font-bold text-yellow-500 font-sans tracking-tight uppercase">¡VICTORIA TOTAL!</h1>
              <p className="text-gray-500">Has unificado todos los territorios bajo tu estandarte.</p>
            </>
          ) : (
            <>
              <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/30">
                <Skull className="w-12 h-12 text-red-500" />
              </div>
              <h1 className="text-4xl font-bold text-red-500 font-sans tracking-tight uppercase">DERROTA</h1>
              <p className="text-gray-500">Tu imperio ha caído. La historia te olvidará...</p>
            </>
          )}

          <div className="grid grid-cols-2 gap-4 text-sm bg-[#0c0e12] p-4 rounded-xl border border-[#1a1f26]">
             <div className="text-left">
                <p className="text-gray-600 uppercase tracking-wider text-[10px] font-bold">Tiempo de Guerra</p>
                <p className="text-white text-lg font-mono">{formatTime(Date.now() - startTime)}</p>
             </div>
             <div className="text-left">
                <p className="text-gray-600 uppercase tracking-wider text-[10px] font-bold">Ciclos Totales</p>
                <p className="text-white text-lg font-mono">{gameState.turn}</p>
             </div>
          </div>

          <button 
            onClick={() => window.location.reload()}
            className="w-full bg-[#1a1f26] hover:bg-[#222933] border border-[#00f2ff]/40 text-[#00f2ff] font-bold py-4 rounded-xl transition-all uppercase tracking-widest text-sm shadow-[0_0_20px_rgba(0,242,255,0.1)]"
          >
            Reestablecer Línea Temporal
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0c0e12] text-gray-300 font-sans overflow-hidden flex flex-col border-4 border-[#1a1f26]">
      {/* Immersive Header */}
      <header className="h-16 bg-[#151921] border-b border-[#00f2ff]/30 px-6 flex items-center justify-between shadow-[0_0_20px_rgba(0,242,255,0.1)] z-10">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-[#00f2ff] to-[#0066ff] rounded-lg shadow-[0_0_15px_rgba(0,242,255,0.4)] flex items-center justify-center font-bold text-black">CT</div>
          <h1 className="text-xl font-bold tracking-widest text-[#00f2ff] uppercase cursor-default">Conquista Total</h1>
          <span className="hidden sm:inline-block px-2 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] rounded border border-blue-500/30 font-mono tracking-tighter uppercase">Alpha Nexus</span>
        </div>
        
        <div className="flex items-center space-x-4 md:space-x-8">
          <div className="flex flex-col items-end">
            <span className="text-[9px] uppercase text-gray-500 font-bold tracking-wider">Oro Imperial</span>
            <div className="flex items-center space-x-2">
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_5px_#facc15]"></div>
              <span className="text-sm md:text-lg font-mono text-yellow-400">{gameState.resources.gold}</span>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] uppercase text-gray-500 font-bold tracking-wider">Energía</span>
            <div className="flex items-center space-x-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#00f2ff] shadow-[0_0_5px_#00f2ff]"></div>
              <span className="text-sm md:text-lg font-mono text-[#00f2ff]">{gameState.resources.energy}</span>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] uppercase text-gray-500 font-bold tracking-wider">Soldados</span>
            <div className="flex items-center space-x-2">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_5px_#ef4444]"></div>
              <span className="text-sm md:text-lg font-mono text-red-400">{gameState.resources.soldiers}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden flex-col md:flex-row">
        <AnimatePresence>
          {showTutorial && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#0c0e12]/80 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div 
                initial={{ y: 20 }}
                animate={{ y: 0 }}
                className="max-w-lg bg-[#151921] border border-[#00f2ff]/30 p-8 rounded-lg shadow-[0_0_40px_rgba(0,242,255,0.1)] relative"
              >
                <h2 className="text-2xl font-bold mb-4 text-[#00f2ff] flex items-center gap-2 uppercase tracking-widest">
                  <Info className="w-6 h-6" /> Protocolo de Inicio
                </h2>
                <div className="space-y-4 text-gray-400 leading-relaxed font-sans text-sm">
                  <p><strong className="text-gray-200">1. Núcleo de Energía & Oro:</strong> Generación automática por ciclo. Construye Minas y Generadores para potenciar el flujo.</p>
                  <p><strong className="text-gray-200">2. Estructuras de Base:</strong> Despliega infraestructuras en el panel lateral para desbloquear capacidades tácticas.</p>
                  <p><strong className="text-gray-200">3. Red Táctica:</strong> Visualiza los sectores en el mapa central. El color indica la afiliación actual.</p>
                  <p><strong className="text-gray-200">4. Despliegue de Fuerza:</strong> El éxito militar requiere superioridad numérica. Ataca solo con datos favorables.</p>
                </div>
                <button 
                  onClick={() => setShowTutorial(false)}
                  className="mt-8 w-full bg-[#1a1f26] border border-[#00f2ff]/40 text-[#00f2ff] font-bold py-4 rounded hover:bg-[#00f2ff] hover:text-black transition-all uppercase tracking-widest text-sm"
                >
                  Confirmar Protocolo <Play className="w-4 h-4 inline-block ml-2 fill-current" />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sidebar: Buildings & Actions */}
        <aside className="w-full md:w-64 bg-[#0c0e12] border-r border-[#1a1f26] p-4 flex flex-col space-y-4 overflow-y-auto">
          <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
            <Building2 className="w-3 h-3" /> Construcción Base
          </h2>

          <div className="space-y-2">
            {(Object.keys(BUILDING_STATS) as BuildingType[]).map(type => (
              <button
                key={type}
                onClick={() => build(type)}
                disabled={gameState.resources.gold < BUILDING_STATS[type].cost.gold || gameState.resources.energy < BUILDING_STATS[type].cost.energy}
                className="w-full group text-left p-3 bg-[#1a1f26] hover:bg-[#222933] border border-[#00f2ff]/20 rounded-lg flex items-center space-x-3 transition-all disabled:opacity-30 disabled:grayscale"
              >
                <div className={`w-10 h-10 rounded flex items-center justify-center transition-transform group-hover:scale-110 
                  ${type === 'mine' ? 'bg-yellow-900/20 text-yellow-500' : 
                    type === 'power_plant' ? 'bg-cyan-900/20 text-[#00f2ff]' :
                    type === 'barracks' ? 'bg-red-900/20 text-red-500' : 'bg-blue-900/20 text-blue-500'}`}>
                  {type === 'mine' ? <Pickaxe className="w-5 h-5" /> : 
                   type === 'power_plant' ? <Zap className="w-5 h-5" /> :
                   type === 'barracks' ? <Sword className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-gray-200 group-hover:text-[#00f2ff] transition-colors">{BUILDING_STATS[type].label}</div>
                  <div className="flex gap-2 text-[9px] font-mono mt-0.5">
                    <span className="text-yellow-500">💰{BUILDING_STATS[type].cost.gold}</span>
                    <span className="text-[#00f2ff]">⚡{BUILDING_STATS[type].cost.energy}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t border-[#1a1f26] space-y-4">
            <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] flex items-center gap-2">
               <Sword className="w-3 h-3" /> Estado de Fuerza
            </h2>
            <button 
              onClick={trainSoldiers}
              className="w-full group px-4 py-3 bg-[#1a1f26] border border-red-500/40 rounded font-bold text-red-400 hover:bg-red-600 hover:text-white transition-all uppercase tracking-widest text-[11px] shadow-[0_0_15px_rgba(239,68,68,0.1)] flex items-center justify-between"
            >
              <span>Reclutar Legión</span>
              <span className="text-[9px] opacity-70 font-mono">50 Oro</span>
            </button>
            <div className="bg-blue-900/5 p-3 rounded-lg border border-blue-500/10 italic text-[10px] text-blue-400/70 leading-relaxed">
              INTEL: El Sector Norte muestra vulnerabilidad en sus defensas automatizadas.
            </div>
          </div>
        </aside>

        {/* Main View: Map & Details */}
        <main className="flex-1 bg-[radial-gradient(circle_at_center,_#1a1f26_0%,_#0c0e12_100%)] relative flex flex-col items-center justify-center p-4 md:p-8">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#00f2ff 1px, transparent 1px)', backgroundSize: '30px 30px' }}></div>
          
          <div className="w-full max-w-4xl flex-1 flex flex-col relative z-20">
            {/* Map Header */}
            <div className="w-full flex items-center justify-between mb-6 px-4">
              <div className="flex items-center gap-6">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase text-gray-500 font-bold tracking-widest">Cronología</span>
                  <span className="text-sm font-mono text-[#00f2ff]">Ciclo {gameState.turn}</span>
                </div>
                <div className="h-6 w-px bg-[#1a1f26]" />
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase text-gray-500 font-bold tracking-widest">Sectores</span>
                  <span className="text-sm font-mono text-white">{gameState.map.filter(t => t.owner === 'player').length} / {MAP_SIZE * MAP_SIZE}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse glow-cyan-strong" />
                <span className="text-[10px] text-gray-400 uppercase tracking-widest">Sistema Operativo</span>
              </div>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row gap-8 items-center lg:items-start">
              {/* Strategic Map */}
              <div 
                className="grid gap-3 p-6 bg-[#0c0e12]/40 rounded-xl border border-[#1a1f26] shadow-2xl"
                style={{ gridTemplateColumns: `repeat(${MAP_SIZE}, 1fr)` }}
              >
                {gameState.map.map((t) => (
                  <motion.button
                    key={t.id}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setSelectedTerritory(t)}
                    className={`
                      w-14 h-14 sm:w-20 sm:h-20 rounded shadow-lg flex flex-col items-center justify-center relative transition-all border
                      ${t.owner === 'player' ? 'bg-blue-900/20 border-[#00f2ff]/50 shadow-[0_0_20px_rgba(0,242,255,0.1)]' : ''}
                      ${t.owner === 'neutral' ? 'bg-[#1a1f26]/50 border-gray-800' : ''}
                      ${t.owner === 'enemy_1' ? 'bg-red-900/20 border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.1)]' : ''}
                      ${t.owner === 'enemy_2' ? 'bg-purple-900/20 border-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.1)]' : ''}
                      ${selectedTerritory?.id === t.id ? 'ring-1 ring-white/50 border-white z-10' : ''}
                    `}
                  >
                    {t.isBase && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-white rounded-full animate-pulse shadow-[0_0_8px_#fff]" />}
                    <span className={`text-[10px] font-mono font-bold ${t.owner === 'player' ? 'text-[#00f2ff]' : t.owner.startsWith('enemy') ? 'text-red-400' : 'text-gray-500'}`}>
                      {t.soldiers}
                    </span>
                    <div className={`
                      w-1.5 h-1.5 rounded-full mt-2
                      ${t.owner === 'player' ? 'bg-[#00f2ff]' : t.owner === 'neutral' ? 'bg-gray-700' : 'bg-red-500'}
                    `}/>
                    <span className="absolute bottom-1 text-[7px] text-gray-600 font-bold">{t.id}</span>
                  </motion.button>
                ))}
              </div>

              {/* Territory Intel & Combat Logs */}
              <div className="w-full lg:w-72 space-y-4">
                {selectedTerritory ? (
                  <motion.div 
                    key={selectedTerritory.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-[#151921] border border-[#1a1f26] p-5 rounded-lg shadow-xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-20 h-20 opacity-5 pointer-events-none">
                        <MapIcon className="w-full h-full text-[#00f2ff]" />
                    </div>
                    
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${selectedTerritory.owner === 'player' ? 'bg-[#00f2ff]' : 'bg-red-500'}`} />
                        Datos del Sector
                    </h3>
                    
                    <div className="mb-4">
                        <h4 className="text-lg font-bold text-white uppercase tracking-tight">{selectedTerritory.name}</h4>
                        <p className="text-[9px] text-[#00f2ff] font-mono">ID_CORE: {selectedTerritory.id}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-6">
                        <div className="bg-[#0c0e12] p-2 border border-[#1a1f26] rounded">
                            <span className="text-[8px] text-gray-600 font-bold uppercase block mb-1">Guarnición</span>
                            <span className="text-sm font-mono text-white">{selectedTerritory.soldiers} <span className="text-[8px] text-gray-500">UNDS</span></span>
                        </div>
                        <div className="bg-[#0c0e12] p-2 border border-[#1a1f26] rounded">
                            <span className="text-[8px] text-gray-600 font-bold uppercase block mb-1">Recursos</span>
                            <span className="text-sm font-mono text-yellow-500">+{selectedTerritory.resources.gold} <span className="text-[8px] text-gray-600">ORO</span></span>
                        </div>
                    </div>

                    {selectedTerritory.owner !== 'player' ? (
                      <button 
                        onClick={() => attack(selectedTerritory.id)}
                        className="w-full group bg-red-600 hover:bg-red-500 text-white font-bold py-3 rounded transition-all flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-[0_4px_15px_rgba(220,38,38,0.2)]"
                      >
                        Lanzar Ataque <Sword className="w-3 h-3" />
                      </button>
                    ) : (
                      <div className="p-3 bg-blue-900/10 border border-[#00f2ff]/20 rounded text-[10px] text-[#00f2ff]/70 text-center uppercase tracking-widest">
                        Sector Bajo Control
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <div className="bg-[#151921]/50 border border-dashed border-[#1a1f26] p-8 rounded-lg text-center">
                    <History className="w-8 h-8 text-gray-700 mx-auto mb-3 opacity-50" />
                    <p className="text-[10px] text-gray-600 uppercase tracking-widest">Esperando Selección Sectorial...</p>
                  </div>
                )}

                {/* Vertical Logs */}
                <div className="bg-[#0c0e12] border border-[#1a1f26] p-4 rounded-lg h-56 flex flex-col">
                  <h4 className="text-[9px] font-bold text-gray-600 uppercase tracking-[0.2em] mb-3">Feed Global de Eventos</h4>
                  <div className="flex-1 overflow-y-auto space-y-2 scrollbar-hide">
                    {gameState.logs.slice(0, 10).map((log, i) => (
                      <div key={i} className="text-[10px] border-l-2 border-[#1a1f26] pl-3 py-1 font-mono text-gray-500 hover:text-[#00f2ff] transition-colors leading-tight">
                        {log}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Immersive Footer */}
      <footer className="h-16 bg-[#0c0e12] border-t border-[#1a1f26] px-6 flex items-center justify-between shadow-[0_-10px_20px_rgba(0,0,0,0.5)] z-10">
        <div className="flex space-x-4">
          <div className="flex items-center space-x-2 bg-[#1a1f26] px-4 py-2 rounded border border-gray-800">
            <span className="text-gray-500 text-[9px] font-bold uppercase tracking-wider">Estado:</span>
            <span className="text-[#00f2ff] text-[10px] font-mono animate-pulse uppercase">Conexión Estable</span>
          </div>
          <div className="hidden sm:flex items-center space-x-2 bg-[#1a1f26] px-4 py-2 rounded border border-gray-800">
            <span className="text-gray-500 text-[9px] font-bold uppercase tracking-wider">Territorios:</span>
            <span className="text-white text-[10px] font-mono">{gameState.map.filter(t => t.owner === 'player').length} / {MAP_SIZE * MAP_SIZE}</span>
          </div>
        </div>
        
        <div className="flex gap-4">
           <div className="flex flex-col items-end justify-center">
              <div className="w-32 h-1.5 bg-[#1a1f26] rounded-full overflow-hidden border border-gray-800">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${(gameState.map.filter(t => t.owner === 'player').length / (MAP_SIZE * MAP_SIZE)) * 100}%` }}
                  className="h-full bg-gradient-to-r from-blue-600 to-[#00f2ff] shadow-[0_0_10px_#00f2ff]" 
                />
              </div>
              <span className="text-[8px] text-gray-600 font-bold uppercase tracking-widest mt-1">Hegemonía del Imperio</span>
           </div>
        </div>
      </footer>
    </div>
  );
}
