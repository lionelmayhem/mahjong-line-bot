import { DataService } from '../services/dataSvc';
import { Formatter } from '../utils/formatter';
import { StateService } from '../services/stateSvc';

export class CommandHandler {

    /**
     * Reverses the most recently added game record.
     */
    static async handleUndo(groupId: string): Promise<string> {
        const db = await DataService.readData();
        const groupGames = db.games.filter(g => g.group_id === groupId);

        if (groupGames.length === 0) {
            return "目前沒有遊戲紀錄可以返回 🀄";
        }

        // The last game added
        const latestGame = groupGames[groupGames.length - 1]!;

        // Reverse stats for each player in that game
        for (const record of latestGame.records) {
            const player = db.players.find(p => p.id === record.player_id);
            if (player) {
                player.total_money -= record.money_change;
                player.total_hu -= record.hu;
                player.total_zimo -= record.zimo;
                player.total_dianpao -= record.dianpao;
                player.games_played -= 1;
            }
        }

        // Remove the game from history
        db.games = db.games.filter(g => g.id !== latestGame.id);

        // Reset state matcher just in case
        StateService.resetState(groupId);

        // Commit to file
        await DataService.writeData(db);

        // Return updated board
        return "↩️ 上一場遊戲已取消！\n\n" + Formatter.generateLeaderboard(db.players);
    }

    /**
     * Merges Player B's stats into Player A, and deletes Player B.
     * Command syntax: "merge players [A] [B]"
     */
    static async handleMerge(groupId: string, playerAName: string, playerBName: string): Promise<string> {
        const db = await DataService.readData();

        const playerA = db.players.find(p => p.name === playerAName);
        const playerB = db.players.find(p => p.name === playerBName);

        if (!playerA || !playerB) {
            return `⚠️ 找不到玩家 ${playerA ? playerBName : playerAName}，請確認名稱。`;
        }

        // Add B to A
        playerA.total_money += playerB.total_money;
        playerA.total_hu += playerB.total_hu;
        playerA.total_zimo += playerB.total_zimo;
        playerA.total_dianpao += playerB.total_dianpao;
        playerA.games_played += playerB.games_played;

        // Update all historic records that had B's name to use A's name
        for (const game of db.games) {
            for (const record of game.records) {
                if (record.player_id === playerB.id) {
                    record.player_id = playerA.id;
                }
            }
        }

        // Delete Player B
        db.players = db.players.filter(p => p.id !== playerB.id);

        await DataService.writeData(db);

        return `🔄 玩家 [${playerBName}] 已成功合併至 [${playerAName}]！\n\n` + Formatter.generateLeaderboard(db.players);
    }

    /**
     * Resets all history completely.
     */
    static async handleReset(groupId: string): Promise<string> {
        const db = await DataService.readData();

        // Optionally clear players completely (easier to start fresh anyway)
        db.players = [];
        // Optionally only clear games for this group, but since it's a simple local JSON, 
        // wiping everything is usually what's expected for a single-group bot.
        db.games = db.games.filter(g => g.group_id !== groupId);

        await DataService.writeData(db);

        return `🗑️ 排行榜與遊戲紀錄已全部清空！祝各位大殺四方 🀄`;
    }

    /**
     * Simply returns the leaderboard table.
     */
    static async handleLeaderboard(): Promise<string> {
        const db = await DataService.readData();
        return Formatter.generateLeaderboard(db.players);
    }
}
