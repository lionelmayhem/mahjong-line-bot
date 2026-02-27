import { Player } from '../services/dataSvc';
import table from 'text-table';
import stringWidth from 'string-width';

export class Formatter {

    static generateLeaderboard(players: Player[]): string {
        if (players.length === 0) return "目前尚無排名紀錄 🀄";

        const sorted = [...players].sort((a, b) => b.total_money - a.total_money);

        let output = `🏆 【 目前總排行榜 】 🏆\n\n`;

        const rows: any[][] = [
            ['排名', '玩家', '金額', '胡', '自摸', '放槍']
        ];

        sorted.forEach((p, index) => {
            const name = p.name.substring(0, 2);

            let moneyStr = p.total_money.toString();
            if (p.total_money > 0) moneyStr = '+' + moneyStr;
            else if (p.total_money === 0) moneyStr = '0';

            rows.push([
                (index + 1).toString(),
                name,
                moneyStr,
                p.total_hu.toString(),
                p.total_zimo.toString(),
                p.total_dianpao.toString()
            ]);
        });

        const ascTable = table(rows, {
            align: ['r', 'l', 'r', 'r', 'r', 'r'],
            stringLength: (str: string) => stringWidth(str)
        });

        output += ascTable;
        return output.trimEnd();
    }
}
