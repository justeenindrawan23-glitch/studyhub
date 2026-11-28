import { NextResponse } from "next/server";

/** Tells the browser whether AI features can run, without ever exposing the key. */
export function GET() {
  return NextResponse.json({ aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY) });
}
