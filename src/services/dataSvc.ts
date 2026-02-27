import fs from 'fs';
import path from 'path';

export interface Player {
    id: string; // The player's name serves as their unique ID
    name: string;
    total_money: number;
    total_hu: number;
    total_zimo: number;
    total_dianpao: number;
    games_played: number;
}

export interface GameRecord {
    player_id: string;
    money_change: number;
    hu: number;
    zimo: number;
    dianpao: number;
}

export interface Game {
    id: string; // UUID or timestamp based
    group_id: string;
    timestamp: number;
    records: GameRecord[];
}

export interface AppData {
    players: Player[];
    games: Game[];
}

const DATA_FILE = path.join(process.cwd(), 'data.json');

export class DataService {
    
    private static _lock = false; // Simple mutex to prevent concurrent writes

    static async readData(): Promise<AppData> {
        try {
            if (!fs.existsSync(DATA_FILE)) {
                return { players: [], games: [] };
            }
            const data = fs.readFileSync(DATA_FILE, 'utf-8');
            return JSON.parse(data) as AppData;
        } catch (error) {
            console.error('Error reading data:', error);
            return { players: [], games: [] };
        }
    }

    static async writeData(data: AppData): Promise<void> {
        // Wait for lock
        while (this._lock) {
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        this._lock = true;
        try {
            fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
        } catch (error) {
            console.error('Error writing data:', error);
        } finally {
            this._lock = false;
        }
    }

    // Helper: Find or create a player
    static async getOrCreatePlayer(name: string, currentData: AppData): Promise<Player> {
        let player = currentData.players.find(p => p.name === name);
        if (!player) {
            player = {
                id: name,
                name: name,
                total_money: 0,
                total_hu: 0,
                total_zimo: 0,
                total_dianpao: 0,
                games_played: 0
            };
            currentData.players.push(player);
        }
        return player;
    }
}
