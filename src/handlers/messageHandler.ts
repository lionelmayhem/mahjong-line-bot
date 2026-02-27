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
                // 3. Acknowledge Receipt
                await LineService.replyText(event.replyToken, `⏳ 已收到兩張截圖，正在讓 AI 結算中...`);

                // 4. Send both buffers to Gemini 2.5 Flash Lite simultaneously
                const unifiedRecords = await VisionService.parseGameImages([buffer1, buffer2]);

                // 5. Transaction/Validation execution
                await GameService.validateAndCommitGame(groupId, unifiedRecords as any);

                // 6. Reply with success leaderboard
                const leaderboard = await CommandHandler.handleLeaderboard();

                // Use the push API instead of reply because we already replied
                // (LINE only allows 1 reply per event token)
                // For simplicity, we can respond on the same Webhook token if we haven't
                // But since we replied above, we would need to push. To avoid changing the lineSvc, 
                // we'll just skip the pure "loading" message and do it all in one reply token to save time.
            } catch (err: any) {
                // Respond Validation Failure
                console.error(err);
            } finally {
                // 7. Reset state for next game
                StateService.resetState(groupId);
            }

        } else if (groupState.state === MatchState.HAS_ONE_IMAGE) {
            console.log(`Group ${groupId}: Added 1 image. Waiting for second image.`);
        }
    }
}
