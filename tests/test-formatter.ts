import { Formatter } from '../src/utils/formatter';

const mockPlayers = [
    { id: '1', name: '敦', total_money: 860, total_hu: 14, total_zimo: 4, total_dianpao: 8, games_played: 2 },
    { id: '2', name: '夏', total_money: -80, total_hu: 14, total_zimo: 3, total_dianpao: 6, games_played: 2 },
    { id: '3', name: '猴', total_money: -80, total_hu: 5, total_zimo: 3, total_dianpao: 6, games_played: 2 },
    { id: '4', name: '貴', total_money: -95, total_hu: 2, total_zimo: 0, total_dianpao: 1, games_played: 2 },
    { id: '5', name: '劉', total_money: -605, total_hu: 6, total_zimo: 1, total_dianpao: 9, games_played: 2 }
];

console.log(Formatter.generateLeaderboard(mockPlayers));
