import { GoogleGenAI, FunctionCallingConfigMode, type Schema } from "@google/genai";
import type { AIProvider, GenerateObjectInput, GenerateTextInput } from "./types";

// Google retired gemini-2.5-flash for new usage — gemini-3.5-flash-lite is
// its direct, currently-supported replacement (same error Google's own API
// returns when the old name is requested: "no longer available to new
// users... use models/gemini-3.5-flash-lite").
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

/**
 * The plain JSON-Schema objects every feature in src/lib already builds
 * (e.g. research-schema.ts) use lowercase JSON Schema `type` strings and a
 * `type: [X, "null"]` tuple for nullable fields. Gemini's function-calling
 * Schema instead wants uppercase `Type` enum values and a separate
 * `nullable: true` flag. This walks the schema and converts it.
 */
function toGeminiSchema(node: unknown): Schema {
  if (node === null || typeof node !== "object") {
    return node as Schema;
  }
  const input = node as Record<string, unknown>;
  const out: Record<string, unknown> = { ...input };

  let type = input.type;
  if (Array.isArray(type)) {
    const nonNull = type.filter((t) => t !== "null");
    if (type.includes("null")) out.nullable = true;
    type = nonNull[0];
  }
  if (typeof type === "string") {
    out.type = type.toUpperCase();
  }

  if (input.properties && typeof input.properties === "object") {
    out.properties = Object.fromEntries(
      Object.entries(input.properties as Record<string, unknown>).map(([key, value]) => [
        key,
        toGeminiSchema(value),
      ]),
    );
  }
  if (input.items) {
    out.items = toGeminiSchema(input.items);
  }

  return out as Schema;
}

export class GeminiProvider implements AIProvider {
  private client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async generateObject<T>({
    system,
    messages,
    schema,
    jsonSchema,
    toolName,
  }: GenerateObjectInput<T>): Promise<T> {
    const response = await this.client.models.generateContent({
      model: MODEL,
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      config: {
        systemInstruction: system,
        tools: [
          {
            functionDeclarations: [
              {
                name: toolName,
                description: `Return the ${toolName} result as structured data.`,
                parameters: toGeminiSchema(jsonSchema),
              },
            ],
          },
        ],
        toolConfig: {
          functionCallingConfig: {
            mode: FunctionCallingConfigMode.ANY,
            allowedFunctionNames: [toolName],
          },
        },
      },
    });

    const call = response.functionCalls?.find((c) => c.name === toolName);
    if (!call || !call.args) {
      throw new Error(`AI provider did not return a ${toolName} result.`);
    }

    return schema.parse(call.args);
  }

  async generateText({ system, messages }: GenerateTextInput): Promise<string> {
    const response = await this.client.models.generateContent({
      model: MODEL,
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      config: {
        systemInstruction: system,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("AI provider did not return a text response.");
    }

    return text;
  }
}
