import { WebhookEvent, MessageEvent, TextEventMessage, ImageEventMessage } from '@line/bot-sdk';
import { LineService } from '../services/lineSvc';
import { VisionService } from '../services/visionSvc';
import { StateService, MatchState } from '../services/stateSvc';
import { GameService } from '../services/gameSvc';
import { CommandHandler } from './commandHandler';

export class MessageHandler {

    /**
     * Entry point for all incoming LINE webhook events.
     */
    static async handleEvent(event: WebhookEvent) {
        if (event.type !== 'message') return;

        const messageEvent = event as MessageEvent;
        // Group chats have source.groupId, fallback to userId for direct test messages
        const groupId = messageEvent.source.type === 'group' ? messageEvent.source.groupId : messageEvent.source.userId;

        if (!groupId) return;

        try {
            if (messageEvent.message.type === 'text') {
                await this.handleText(messageEvent, groupId);
            } else if (messageEvent.message.type === 'image') {
                await this.handleImage(messageEvent, groupId);
            }
        } catch (error: any) {
            console.error('Error handling event:', error);
            await LineService.replyText(messageEvent.replyToken, `⚠️ 發生錯誤：\n${error.message || '未知錯誤'}`);
        }
    }

    private static async handleText(event: MessageEvent, groupId: string) {
        const message = event.message as TextEventMessage;
        const text = message.text.trim().toLowerCase();

        let reply: string | undefined;

        if (text === 'undo update' || text === 'undo') {
            reply = await CommandHandler.handleUndo(groupId);
        } else if (text === 'reset') {
            reply = await CommandHandler.handleReset(groupId);
        } else if (text === 'rank' || text === '排行榜') {
            reply = await CommandHandler.handleLeaderboard();
        } else if (text.startsWith('merge players')) {
            // "merge players A B" regex
            const match = text.match(/^merge players\s+(\S+)\s+(\S+)$/i);
            if (match) {
                // To preserve exact casing, we use the original text for the match
                const origMatch = message.text.trim().match(/^merge players\s+(\S+)\s+(\S+)$/i);
                if (origMatch && origMatch[1] && origMatch[2]) {
                    reply = await CommandHandler.handleMerge(groupId, origMatch[1], origMatch[2]);
                }
            } else {
                reply = "指令格式錯誤。請使用: merge players [新名稱] [舊名稱]";
            }
        }

        if (reply) {
            await LineService.replyText(event.replyToken, reply);
        }
    }

    private static async handleImage(event: MessageEvent, groupId: string) {
        const message = event.message as ImageEventMessage;

        // 1. Download Image Buffer
        const imageBuffer = await LineService.downloadImage(message.id);

        // 2. Buffer into State
        const groupState = StateService.addImage(groupId, imageBuffer);

        if (groupState.state === MatchState.READY_TO_VALIDATE) {

            // Extract the two buffers
            const buffer1 = groupState.imageBuffer1!;
            const buffer2 = groupState.imageBuffer2!;

            try {
                // We shouldn't send a "loading" reply because LINE only allows 1 reply per token, 
                // and Push messages have a strict free-tier limit. So we just wait and reply with the final result.

                // 3. Send both buffers to Gemini 2.5 Flash Lite simultaneously
                const unifiedRecords = await VisionService.parseGameImages([buffer1, buffer2]);

                // 4. Transaction/Validation execution
                await GameService.validateAndCommitGame(groupId, unifiedRecords as any);

                // 5. Reply with success leaderboard
                const leaderboard = await CommandHandler.handleLeaderboard();
                await LineService.replyText(event.replyToken, `✅ 結算成功！\n\n${leaderboard}`);

            } catch (err: any) {
                // Respond Validation Failure
                console.error(err);
                await LineService.replyText(event.replyToken, `❌ 結算發生錯誤：\n${err?.message || '未知錯誤'}`);
            } finally {
                // 6. Reset state for next game
                StateService.resetState(groupId);
            }

        } else if (groupState.state === MatchState.HAS_ONE_IMAGE) {
            console.log(`Group ${groupId}: Added 1 image. Waiting for second image.`);
        }
    }
}
