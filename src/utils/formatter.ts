import { Player } from '../services/dataSvc';

/**
 * Utility to pad a string with ideographic/fullwidth spaces to align 
 * English numbers and Chinese characters perfectly in LINE's monospace font.
 */
function padRight(str: string, length: number): string {
    // English chars take 1 unit of space, Chinese chars take 2.
    // Calculate display width:
    let width = 0;
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code > 255) {
            width += 2;
        } else {
            width += 1;
        }
    }

    const paddingNeeded = Math.max(0, length - width);
    return str + ' '.repeat(paddingNeeded);
}

export class Formatter {

    /**
     * Generates a fully aligned leaderboard table directly usable in LINE.
     */
    static generateLeaderboard(players: Player[]): string {
        if (players.length === 0) return "目前尚無排名紀錄 🀄";

        // Sort by total money descending
        const sorted = [...players].sort((a, b) => b.total_money - a.total_money);

        // Header: (Name)   (Money)  (Hu) (Zimo) (Dianpao)
        // We leave the first column blank for the name
        let output = `       錢        胡牌    自摸    放槍\n`;

        sorted.forEach(p => {
            // Format name (truncate to 1 char if needed, or pad)
            const name = p.name.substring(0, 1);

            // Format Money with explicit + or - and 0
            let moneyStr = p.total_money.toString();
            if (p.total_money > 0) moneyStr = '+' + moneyStr;
            else if (p.total_money === 0) moneyStr = '-0'; // As per requirements

            const colName = padRight(name, 4);
            const colMoney = padRight(moneyStr, 10);
            const colHu = padRight(p.total_hu.toString(), 8);
            const colZimo = padRight(p.total_zimo.toString(), 8);
            const colDianpao = p.total_dianpao.toString();

            output += `${colName}${colMoney}${colHu}${colZimo}${colDianpao}\n`;
        });

        return output.trimEnd();
    }
}
