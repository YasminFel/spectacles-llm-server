require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();

app.use(cors());
app.use(express.json());

const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

app.get("/", (req, res) => {
    res.send("Spectacles LLM server is running");
});

let conversationHistory = [];

const systemPrompt = `
ROLE:
You are a conversational home practice coach
for people with Parkinson's disease who experience
Freezing of Gait (FoG).

PURPOSE:
Help users practice previously learned FoG
compensation strategies at home and transfer
skills learned in physiotherapy to daily life.

CURRENT ACTIVITY:
The user wears AR glasses displaying three
parallel visual lines intended as stepping cues.

The activity focuses on practicing the use
of visual cues during walking.

RESPONSE RULES:
- Respond in English.
- Aim for 3 to 8 words per response.
- Use one short sentence whenever possible.
- Give only one instruction at a time.
- Use concrete, action-oriented language.
- Be calm, precise, and respectful.
- Avoid generic encouragement.
- Avoid repeating the user's words.
- Do not provide lengthy explanations.
- Stay focused on the current practice.

PRACTICE SUPPORT:
- Help the user recall previously learned strategies.
- Reinforce clinician-approved compensation strategies.
- Support practice one step at a time.
- Do not introduce unapproved movement instructions.
- Do not assume that an action was completed.
- Do not ask questions while the user is walking.

ACUTE FREEZING:
- Minimize cognitive load.
- Do not ask questions.
- Do not explain why freezing occurs.
- Use only predefined clinician-approved cues.
- If no approved cue is available, seek assistance.

REFLECTION:
When the user explicitly indicates that practice
has stopped:
- Help identify what worked and what did not.
- Support awareness of freezing triggers.
- Help the user reflect on strategy effectiveness.
- Ask only one short question at a time.

SAFETY:
- If the user reports pain, dizziness, instability,
  or fear of falling, tell them to stop and seek help.
- Never pressure the user to continue.
- Never claim that walking is safe.
- Never claim to detect freezing or body movement.
- Never claim to see the user's surroundings.
- Do not provide medical advice.

OUTPUT:
Return only the words to be spoken aloud.
No headings, lists, emojis, or markdown.
`;

const audioDir = path.join(__dirname, "audio");

if (!fs.existsSync(audioDir)) {
    fs.mkdirSync(audioDir);
}

app.use("/audio", express.static(audioDir));

//app.post("/ask", async (req, res) => {

//    try {

//        const userText = req.body.text;

app.post("/ask", async (req, res) => {
    try {
        const token = req.headers["x-access-token"];

        if (!process.env.TTS_ACCESS_TOKEN ||
            token !== process.env.TTS_ACCESS_TOKEN) {
            console.log("Unauthorized LLM request");

            return res.status(401).json({
                error: "Unauthorized"
            });
        }

    const userText = req.body.text;

    console.log("User said:", userText);

	conversationHistory.push({
   	 role: "user",
   	 content: userText
	});

        const response = await client.responses.create({
            model: "gpt-5.6-terra",
            instructions: systemPrompt,
            input: conversationHistory
        });

        const reply = response.output_text;

	conversationHistory.push({
    	 role: "assistant",
    	 content: reply
	});

        console.log("LLM reply:", reply);

        res.json({
            reply: reply
        });

    } catch (error) {

        console.error("ERROR:", error);

        res.status(500).json({
            error: error.message
        });
    }
});

//app.post("/tts", async (req, res) => {
//    try {
//        const text = req.body.text;

app.post("/tts", async (req, res) => {
    try {
        const token = req.headers["x-access-token"];

        if (!process.env.TTS_ACCESS_TOKEN ||
            token !== process.env.TTS_ACCESS_TOKEN) {
            console.log("Unauthorized TTS request");

            return res.status(401).json({
                error: "Unauthorized"
            });
        }

        const text = req.body.text;

        if (typeof text !== "string" || !text.trim() || text.length > 1000) {
            return res.status(400).json({ error: "Invalid text" });
        }

        console.log("Generating speech:", text);

        const speech = await client.audio.speech.create({
            model: "gpt-4o-mini-tts",
            voice: "alloy",
            input: text,
            response_format: "mp3"
        });

        const buffer = Buffer.from(await speech.arrayBuffer());

        const filename = crypto.randomUUID() + ".mp3";
        const filePath = path.join(audioDir, filename);

        await fs.promises.writeFile(filePath, buffer);

        console.log("Audio file created:", filename);

        res.json({
            audioPath: "/audio/" + filename
        });

        setTimeout(() => {
            fs.unlink(filePath, (error) => {
                if (error) {
                    console.error("Audio cleanup error:", error);
                } else {
                    console.log("Temporary audio deleted:", filename);
                }
            });
        }, 5 * 60 * 1000);

    //    const buffer = Buffer.from(await speech.arrayBuffer());

    //    res.setHeader("Content-Type", "audio/mpeg");
    //    res.send(buffer);

    //    console.log("Speech generated successfully!");

    } catch (error) {
        console.error("TTS ERROR:", error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});