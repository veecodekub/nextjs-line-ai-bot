import { openai } from "@ai-sdk/openai";
import {
  messagingApi,
  validateSignature,
  WebhookRequestBody,
} from "@line/bot-sdk";
import { generateImage, generateText } from "ai";
import { NextRequest, NextResponse } from "next/server";

import { base64ToFile } from "@/lib/utils";
import { uploadthing } from "@/server/uploadthing";
import { devToolsMiddleware } from "@ai-sdk/devtools";
import { wrapLanguageModel } from "ai";

const { MessagingApiClient } = messagingApi;

const client = new MessagingApiClient({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN!,
});

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-line-signature")!;

  const isValid = validateSignature(
    body,
    process.env.LINE_CHANNEL_SECRET!,
    signature
  );

  if (!isValid) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  const data = JSON.parse(body) as WebhookRequestBody;

  for (const event of data.events) {
    if (event.type === "message" && event.message.type === "text") {
      await client.showLoadingAnimation({
        chatId: event.source.userId!,
        loadingSeconds: 60,
      });

      if (event.message.text.startsWith("@สร้างรูป ")) {
        const prompt = event.message.text.replace("@สร้างรูป ", "").trim();

        const { images } = await generateImage({
          model: openai.image("dall-e-3"),
          prompt: prompt,
          n: 1,
          size: "1024x1024",
        });

        const image = images[0];
        const file = base64ToFile(image.base64, "image", image.mediaType);
        const { data, error } = await uploadthing.uploadFiles(file);

        if (error) {
          await client.replyMessage({
            replyToken: event.replyToken,
            messages: [
              {
                type: "text",
                text: "ไม่สามารถสร้างรูปได้ กรุณาลองใหม่อีกครั้ง",
              },
            ],
          });
        } else {
          await client.replyMessage({
            replyToken: event.replyToken,
            messages: [
              {
                type: "image",
                previewImageUrl: data.ufsUrl,
                originalContentUrl: data.ufsUrl,
              },
            ],
          });
        }
      } else {
        const { text } = await generateText({
          model:
            process.env.NODE_ENV === "development"
              ? wrapLanguageModel({
                  model: openai("gpt-5-mini"),
                  middleware: devToolsMiddleware(),
                })
              : openai("gpt-5-mini"),
          tools: {
            web_search: openai.tools.webSearch({
              searchContextSize: "low",
            }),
          },
          system: "You are a helpful assistant.",
          prompt: event.message.text,
          providerOptions: {
            openai: {
              reasoningEffort: "low",
              textVerbosity: "low",
            },
          },
        });

        await client.replyMessage({
          replyToken: event.replyToken,
          messages: [{ type: "text", text }],
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
