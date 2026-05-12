import { GoogleGenAI, Type } from "@google/genai";
import { ExtractedProfessional } from "../types";

let aiClient: GoogleGenAI | null = null;

function getAiClient() {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY environment variable is required");
    aiClient = new GoogleGenAI({ apiKey: key });
  }
  return aiClient;
}

export async function extractProfessionalsFromImage(base64Data: string, mimeType: string): Promise<ExtractedProfessional[]> {
  const ai = getAiClient();
  const prompt = `Extract all professionals listed in the image. You should extract their full name along with any credentials in parenthesis (e.g., 'Pinili, Michelle C (R.N.)' or 'Nguyen, Minh Ngoc (M.D.)'), their role (e.g., 'REGISTERED NURSE' or 'Physician'), and their specialty (e.g., 'GENERAL, OTHER' or 'Internal Medicine'). Return exactly a JSON array containing the objects.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType: mimeType } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          professionals: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "Name including credentials" },
                role: { type: Type.STRING, description: "Role, usually uppercase or Title case" },
                specialty: { type: Type.STRING, description: "Specialty, typically underneath the role" }
              },
              required: ["name", "role", "specialty"]
            }
          }
        },
        required: ["professionals"]
      }
    }
  });

  const text = response.text;
  if (!text) return [];

  let cleanText = text.trim();
  if (cleanText.startsWith('```')) {
    cleanText = cleanText.replace(/^```(?:json)?\n/, '').replace(/\n```$/, '');
  }

  try {
    const parsed = JSON.parse(cleanText);
    const professionalsArray = parsed.professionals || [];
    if (!Array.isArray(professionalsArray)) {
       throw new Error("Response is missing 'professionals' array.");
    }
    return professionalsArray.map((item: any) => ({
      name: item.name?.trim() || "Unknown Name",
      role: item.role?.trim() || "Unknown Role",
      specialty: item.specialty?.trim() || "Unknown Specialty"
    }));
  } catch (e) {
    console.error("Failed to parse AI response as JSON:", text);
    throw new Error(`Failed to parse: ${e instanceof Error ? e.message : 'Unknown error'}. Raw: ${text.substring(0, 100)}...`);
  }
}
