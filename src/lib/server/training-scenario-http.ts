import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiError } from "../training/http";
import {
  trainingSessionCookie,
  verifyTrainingSession,
} from "./training-session";

const privateHeaders = { "Cache-Control": "private, no-store" };

export function scenarioJson<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders });
}

export function privateScenarioResponse(response: Response) {
  response.headers.set("Cache-Control", privateHeaders["Cache-Control"]);
  return response;
}

export function scenarioError(...args: Parameters<typeof apiError>) {
  return privateScenarioResponse(apiError(...args));
}

export function hasMatchingScenarioOrigin(request: Request) {
  const origin = request.headers.get("Origin");
  const url = new URL(request.url);
  // Next.js normalizes loopback addresses, while browsers send the original host.
  const requestOrigin = `${url.protocol}//${request.headers.get("Host") ?? url.host}`;
  return origin === null || origin === requestOrigin;
}

export function sessionSecret() {
  const secret = process.env.TRAINING_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export async function readScenarioSession(secret: string, now: Date) {
  const token = (await cookies()).get(trainingSessionCookie)?.value;
  return verifyTrainingSession(token, secret, now);
}
