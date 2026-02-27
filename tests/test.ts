import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { VisionService } from '../src/services/visionSvc';
import { GameService } from '../src/services/gameSvc';
import { CommandHandler } from '../src/handlers/commandHandler';

const TEST_GROUP = "test-group-123";

async function runTest() {
    console.log("=== STARTING FULL END-TO-END TEST ===\n");

    // 1. You should place your two test images in the root directory named:
    const statsPath1 = path.join(process.cwd(), 'test_stats.jpg');
    const moneyPath1 = path.join(process.cwd(), 'test_money.jpg');

    const statsPath2 = path.join(process.cwd(), 'test_stats2.jpg');
    const moneyPath2 = path.join(process.cwd(), 'test_money2.jpg');

    if (!fs.existsSync(statsPath1) || !fs.existsSync(moneyPath2)) {
        console.log("Please ensure all 4 test images are in the root directory.");
        return;
    }

    const sB1 = fs.readFileSync(statsPath1);
    const mB1 = fs.readFileSync(moneyPath1);
    const sB2 = fs.readFileSync(statsPath2);
    const mB2 = fs.readFileSync(moneyPath2);

    try {
        // --- PHASE 1: RESET ---
        console.log("1. Testing 'reset' command...");
        const resetResult = await CommandHandler.handleReset(TEST_GROUP);
        console.log(resetResult, "\n");


        // --- PHASE 2: MATCH 1 ---
        console.log("2. Parsing Match 1 via Gemini concurrently...");
        const game1 = await VisionService.parseGameImages([sB1, mB1]);
        console.log("Gemini Dual Result 1:", JSON.stringify(game1, null, 2));

        console.log("Validating and saving to testing DB...");
        await GameService.validateAndCommitGame(TEST_GROUP, game1 as any);
        console.log("Game 1 successfully committed!\n");


        // --- PHASE 3: MATCH 2 ---
        console.log("3. Parsing Match 2 via Gemini concurrently...");
        const game2 = await VisionService.parseGameImages([sB2, mB2]);
        console.log("Gemini Dual Result 2:", JSON.stringify(game2, null, 2));

        console.log("Validating and saving to testing DB...");
        await GameService.validateAndCommitGame(TEST_GROUP, game2 as any);
        console.log("Game 2 successfully committed!\n");


        // --- PHASE 4: CHECK LEADERBOARD INTERMEDIATE ---
        console.log("4. Checking Accumulated Leaderboard...");
        let rankText = await CommandHandler.handleLeaderboard();
        console.log(rankText, "\n");


        // --- PHASE 5: MERGE PLAYERS ---
        // Let's pretend '莊' and '敦' are the same person and we want to merge them into '敦'
        console.log("5. Testing 'merge' command (Merging '莊' into '敦')...");
        const mergeResult = await CommandHandler.handleMerge(TEST_GROUP, "敦", "莊");
        console.log(mergeResult, "\n");


        // --- PHASE 6: FINAL LEADERBOARD ---
        console.log("6. Checking Final Leaderboard State After Merge...");
        rankText = await CommandHandler.handleLeaderboard();
        console.log(rankText, "\n");

        console.log("=== END TO END TEST COMPLETE ===");

    } catch (e: any) {
        console.error("Test Failed:", e.message);
    }
}

runTest();
