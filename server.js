require("dotenv").config();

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

app.post("/ask", async (req, res) => {

    try {

        const userText = req.body.text;

        console.log("User said:", userText);

	conversationHistory.push({
   	 role: "user",
   	 content: userText
	});

        const response = await client.responses.create({
            model: "gpt-5.6-terra",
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

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});