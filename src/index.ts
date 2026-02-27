import 'dotenv/config';
import express from 'express';
import { lineMiddleware, lineClient } from './services/lineSvc';
import { MessageHandler } from './handlers/messageHandler';

const app = express();
const port = process.env.PORT || 3000;

// Health check endpoint
app.get('/health', (req, res) => {
    res.send('Mahjong Bot is running 🀄');
});

// LINE Webhook Endpoint
// The middleware is crucial for verifying the LINE signature
app.post('/webhook', lineMiddleware, async (req, res) => {
    try {
        const events = req.body.events;

        // Process all events concurrently
        const results = await Promise.all(
            events.map(async (event: any) => {
                return MessageHandler.handleEvent(event);
            })
        );

        // Return 200 OK immediately as per LINE API requirements
        res.status(200).json(results);
    } catch (err) {
        console.error('Webhook Error:', err);
        res.status(500).end();
    }
});

app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
