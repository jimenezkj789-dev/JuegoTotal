/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ResourceType = 'gold' | 'energy' | 'soldiers';

export interface Resources {
  gold: number;
  energy: number;
  soldiers: number;
}

export type BuildingType = 'mine' | 'power_plant' | 'barracks' | 'defense';

export interface Building {
  id: string;
  type: BuildingType;
  level: number;
  position: { x: number; y: number };
}

export interface Territory {
  id: string;
  owner: 'player' | 'enemy_1' | 'enemy_2' | 'neutral';
  soldiers: number;
  resources: Resources;
  isBase: boolean;
  name: string;
}

export interface GameState {
  resources: Resources;
  buildings: Building[];
  map: Territory[];
  turn: number;
  gameStatus: 'playing' | 'victory' | 'defeat';
  logs: string[];
}

export const INITIAL_RESOURCES: Resources = {
  gold: 500,
  energy: 100,
  soldiers: 10,
};

export const BUILDING_STATS: Record<BuildingType, { cost: Resources; production: Partial<Resources>; label: string }> = {
  mine: {
    cost: { gold: 100, energy: 20, soldiers: 0 },
    production: { gold: 20 },
    label: 'Mina de Oro',
  },
  power_plant: {
    cost: { gold: 150, energy: 0, soldiers: 0 },
    production: { energy: 30 },
    label: 'Planta de Energía',
  },
  barracks: {
    cost: { gold: 200, energy: 50, soldiers: 0 },
    production: { soldiers: 5 },
    label: 'Cuartel',
  },
  defense: {
    cost: { gold: 300, energy: 30, soldiers: 0 },
    production: {},
    label: 'Torre de Defensa',
  },
};
