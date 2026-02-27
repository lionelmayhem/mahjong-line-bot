import { DataService, AppData, Player, GameRecord, Game } from './dataSvc';
import { v4 as uuidv4 } from 'uuid';

export class GameService {

    /**
     * Validates and applies a newly paired game state to the cumulative JSON database.
     * Throws an error string if validation fails, which can be sent back to LINE users.
     */
    static async validateAndCommitGame(groupId: string, records: (Omit<GameRecord, 'player_id'> & { name: string })[]): Promise<void> {

        // Validation: Exact 4 players in each list
        if (records.length !== 4) throw new Error("解析錯誤：必須精確包含 4 位玩家。");

        // Validation: Unique names per image
        const names = [...new Set(records.map(r => r.name))];
        if (names.length !== 4) throw new Error("解析錯誤：玩家名稱不可重複。");

        // Validation: Zero-Sum Rule for Money
        const totalMoney = records.reduce((sum, r) => sum + r.money_change, 0);
        if (totalMoney !== 0) {
            throw new Error(`結算金額加總不為0！ (總計: ${totalMoney})，請檢查圖片是否清楚。`);
        }

        // Read DB
        const dbData = await DataService.readData();

        // 1. Convert to strict unified GameRecord array mapped to DB IDs
        const unifiedRecords: GameRecord[] = records.map(r => ({
            player_id: r.name, // The unique ID is functionally their name string
            money_change: r.money_change,
            hu: r.hu,
            zimo: r.zimo,
            dianpao: r.dianpao
        }));

        // 2. Create historical Game object
        const newGame: Game = {
            id: uuidv4(),
            group_id: groupId,
            timestamp: Date.now(),
            records: unifiedRecords
        };

        // 3. Mutate Global Data (Transactions)
        for (const record of newGame.records) {
            // This implicitly creates auto-new players
            const player = await DataService.getOrCreatePlayer(record.player_id, dbData);

            // Add updates
            player.total_money += record.money_change;
            player.total_hu += record.hu;
            player.total_zimo += record.zimo;
            player.total_dianpao += record.dianpao;
            player.games_played += 1;
        }

        // 4. Save historic games
        dbData.games.push(newGame);

        // 5. Commit Data to File
        await DataService.writeData(dbData);
    }
}
