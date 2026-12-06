const maxBodyBytes = 4 * 1024;

export function apiError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
) {
  return Response.json(
    { error: { code, message, ...(fieldErrors && { fieldErrors }) } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function validationError(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
) {
  const fields = new Map<string, string>();

  for (const issue of issues) {
    const field = issue.path[0] === "inputs" ? issue.path[1] : issue.path[0];
    if (typeof field === "string" && !fields.has(field)) {
      fields.set(field, issue.message);
    }
  }

  return apiError(
    422,
    "VALIDATION_ERROR",
    fields.size
      ? "Correct the indicated fields and try again."
      : "The request contains invalid fields.",
    fields.size ? Object.fromEntries(fields) : undefined,
  );
}

type JsonBody =
  { ok: true; value: unknown } | { ok: false; response: Response };

function bodyTooLarge(): JsonBody {
  return {
    ok: false,
    response: apiError(
      413,
      "BODY_TOO_LARGE",
      "The request body exceeds 4 KiB.",
    ),
  };
}

function malformedJson(): JsonBody {
  return {
    ok: false,
    response: apiError(400, "INVALID_JSON", "Send a valid JSON request body."),
  };
}

export async function readJsonBody(request: Request): Promise<JsonBody> {
  const mediaType = request.headers
    .get("Content-Type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (mediaType !== "application/json") {
    return {
      ok: false,
      response: apiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Send the request as application/json.",
      ),
    };
  }

  if (Number(request.headers.get("Content-Length")) > maxBodyBytes) {
    return bodyTooLarge();
  }

  if (!request.body) return malformedJson();

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let received = 0;
  let json = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      received += value.byteLength;
      if (received > maxBodyBytes) {
        void reader.cancel().catch(() => undefined);
        return bodyTooLarge();
      }
      json += decoder.decode(value, { stream: true });
    }

    return { ok: true, value: JSON.parse(json + decoder.decode()) as unknown };
  } catch {
    return malformedJson();
  } finally {
    reader.releaseLock();
  }
}
