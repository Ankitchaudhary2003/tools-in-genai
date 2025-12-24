// ---------- IMPORTS ----------
import "dotenv/config";
import { GoogleGenAI, Type } from "@google/genai";
import readlineSync from "readline-sync";
import fetch from "node-fetch"; // Node.js 18+ me fetch available, otherwise install node-fetch

// ---------- INITIALIZE AI ----------
const ai = new GoogleGenAI({
  
});

// ---------- TOOLS ----------

// Crypto Currency Tool
async function cryptoCurrency({ coin }) {
  const response = await fetch(
    `https://api.coingecko.com/api/v3/coins/markets?vs_currency=inr&ids=${coin}`
  );
  return await response.json();
}

// Weather Tool
async function weatherInformation({ city }) {
  const response = await fetch(
    `http://api.weatherapi.com/v1/current.json?key=d13ce74e83e3449ab3e144027250906&q=${city}&aqi=no`
  );
  return await response.json();
}

// ---------- TOOL SCHEMAS ----------

const cryptoInfo = {
  name: "cryptoCurrency",
  description: "Returns current price of a cryptocurrency",
  parameters: {
    type: Type.OBJECT,
    properties: {
      coin: { type: Type.STRING }
    },
    required: ["coin"]
  }
};

const weatherInfo = {
  name: "weatherInformation",
  description: "Returns current weather of a city",
  parameters: {
    type: Type.OBJECT,
    properties: {
      city: { type: Type.STRING }
    },
    required: ["city"]
  }
};

// ---------- HISTORY & TOOL MAPPING ----------
const History = [];

const toolFunctions = {
  cryptoCurrency,
  weatherInformation
};

// ---------- AGENT FUNCTION ----------
async function runAgent() {
  // 1️⃣ First call to see if function call is needed
  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: History,
    config: {
      systemInstruction:
        `You are a helpful AI assistant.You can answer general knowledge, 
        casual questions, explanations, and conversations normally.
        You also have access to two tools:
1. Weather tool – use ONLY when the user asks about weather of a city.
2. Crypto price tool – use ONLY when the user asks about cryptocurrency prices.
If the user's question is NOT related to weather or crypto,
answer normally using your own knowledge.
Do NOT refuse normal questions.
Do NOT say you are limited to tools.`,
      
      tools: [{ functionDeclarations: [cryptoInfo, weatherInfo] }]
    }
  });

  if (result.functionCalls && result.functionCalls.length > 0) {
    const functionCall = result.functionCalls[0];
    const { name, args } = functionCall;

    // 2️⃣ Execute the tool function
    const response = await toolFunctions[name](args);

    // 3️⃣ Push function call and response into history
    History.push({
      role: "model",
      parts: [{ functionCall }]
    });

    History.push({
      role: "user",
      parts: [
        {
          functionResponse: {
            name,
            response: { result: response }
          }
        }
      ]
    });

    // 4️⃣ Call the model AGAIN to generate final text
    const finalResult = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: History
    });

    History.push({
      role: "model",
      parts: [{ text: finalResult.text }]
    });

    console.log(finalResult.text);

  } else {
    // Normal text response
    History.push({
      role: "model",
      parts: [{ text: result.text }]
    });

    console.log(result.text);
  }
}

// ---------- CLI LOOP ----------
async function main() {
  while (true) {
    const question = readlineSync.question("Ask me anything: ");

    if (question.toLowerCase() === "exit") break;

    History.push({
      role: "user",
      parts: [{ text: question }]
    });

    await runAgent();
  }
}

// ---------- RUN ----------
main();
