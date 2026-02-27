import { Client, middleware } from '@line/bot-sdk';

export const lineConfig = {
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
    channelSecret: process.env.LINE_CHANNEL_SECRET || ''
};

export const lineClient = new Client(lineConfig);
export const lineMiddleware = middleware(lineConfig);

export class LineService {

    /**
     * Downloads an image from a LINE user message into a Buffer.
     */
    static async downloadImage(messageId: string): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            let data: any[] = [];
            lineClient.getMessageContent(messageId)
                .then((stream) => {
                    stream.on('data', (chunk) => {
                        data.push(Buffer.from(chunk));
                    });
                    stream.on('error', (err) => {
                        reject(err);
                    });
                    stream.on('end', () => {
                        resolve(Buffer.concat(data));
                    });
                })
                .catch((err) => {
                    reject(err);
                });
        });
    }

    /**
     * Sends a simple text reply.
     */
    static async replyText(replyToken: string, text: string): Promise<void> {
        try {
            await lineClient.replyMessage(replyToken, {
                type: 'text',
                text: text
            });
        } catch (e) {
            console.error('Error sending LINE reply:', e);
        }
    }
}
