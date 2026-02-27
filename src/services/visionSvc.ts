import { GoogleGenAI } from '@google/genai';
import { GameRecord } from './dataSvc';

// Initialize the Gemini client using the GEMINI_API_KEY environment variable
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export class VisionService {

    /**
     * Parses BOTH the Mahjong Statistics image and the Money Result image together
     * using Gemini 2.5 Flash Lite.
     * Returns a strictly typed array of 4 unified provisional player records.
     */
    static async parseGameImages(imageBuffers: Buffer[], mimeType: string = 'image/jpeg'): Promise<Array<Omit<GameRecord, 'player_id'> & { name: string }>> {
        if (imageBuffers.length !== 2) {
            throw new Error("Exactly 2 images are required for a complete game analysis.");
        }

        try {
            const prompt = `
You are an expert at parsing Mahjong result screens. 
I have provided TWO images from the exact same game session.

CRITICAL INSTRUCTION: If the provided images DO NOT appear to be valid Mahjong game statistic/scoreboards, or if they are just unrelated/random photos, you MUST immediately return exactly:
{ "players": [] }

Otherwise, your job is to match the players across both images and combine their data.
- One image is the "Statistics" board showing columns for 胡牌 (hu), 自摸 (zimo), and 放槍 (dianpao) for 4 players.
- The other image is the "Money/Score" board showing 1位, 2位, etc., with large positive/negative score numbers for the SAME 4 players.
- Emojis might differ slightly or be missing between images; match them based on the core Chinese characters.
- Return EXACTLY 4 player entries.
- Ensure the sum of all "money" fields equals exactly 0. 

Return ONLY raw JSON matching this structure:
{
  "players": [
    {
      "name": "The closest pure string representation of the name (ignoring emojis ideally)",
      "hu": 0,
      "zimo": 0,
      "dianpao": 0,
      "money": 0
    }
  ]
}`;

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-lite',
                contents: [
                    {
                        role: 'user',
                        parts: [
                            { text: prompt },
                            {
                                inlineData: {
                                    mimeType: mimeType,
                                    data: imageBuffers[0].toString("base64")
                                }
                            },
                            {
                                inlineData: {
                                    mimeType: mimeType,
                                    data: imageBuffers[1].toString("base64")
                                }
                            }
                        ]
                    }
                ],
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.1
                }
            });

            const responseText = response.text || "";
            if (!responseText) {
                throw new Error("AI returned empty response");
            }

            const cleanedText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleanedText);

            if (parsed.players && Array.isArray(parsed.players) && parsed.players.length === 0) {
                throw new Error("提供的圖片似乎不是麻將遊戲的結算畫面，請重新上傳兩張正確的截圖。");
            }

            if (!parsed.players || !Array.isArray(parsed.players) || parsed.players.length !== 4) {
                throw new Error("AI 無法正確分析圖中的四名玩家成績，請確認截圖是否清晰完整。");
            }

            return parsed.players.map((p: any) => ({
                name: String(p.name).trim(),
                hu: Number(p.hu || 0),
                zimo: Number(p.zimo || 0),
                dianpao: Number(p.dianpao || 0),
                money_change: Number(p.money || 0)
            }));

        } catch (error) {
            console.error("Gemini Dual Vision API Error:", error);
            throw new Error("Failed to parse combined game images with AI");
        }
    }
}
