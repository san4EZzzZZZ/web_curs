type FastApiDetail =
  | string
  | { message?: string }
  | Array<{
      loc?: unknown;
      msg?: unknown;
      type?: unknown;
    }>;

function translateMessage(raw: string): string {
  const text = String(raw || "").trim();
  const lower = text.toLowerCase();

  if (!text) return "Произошла ошибка";

  // Pydantic / FastAPI common validations
  if (lower.includes("value is not a valid email address")) return "Некорректный email";
  if (lower.includes("an email address must have an @-sign")) return "Email должен содержать символ @";
  if (lower.includes("field required")) return "Поле обязательно";
  if (lower.includes("string should have at least")) return "Слишком короткое значение";
  if (lower.includes("string should have at most")) return "Слишком длинное значение";

  // Auth
  if (lower.includes("invalid email or password")) return "Неверный email или пароль";
  if (lower.includes("could not validate credentials")) return "Сессия устарела, войдите снова";

  return text;
}

export function formatApiError(detail: unknown): string {
  const d = detail as FastApiDetail;
  if (!d) return "Произошла ошибка";

  if (typeof d === "string") return translateMessage(d);

  if (Array.isArray(d)) {
    const messages = d
      .map((item) => {
        if (!item || typeof item !== "object") return "Ошибка валидации";
        const msg = translateMessage(String((item as any).msg || "Некорректное значение"));
        const loc = Array.isArray((item as any).loc) ? (item as any).loc : [];
        const rawField = loc[loc.length - 1];
        const fieldMap: Record<string, string> = {
          email: "email",
          password: "пароль",
          full_name: "имя",
          body: "данные",
        };
        const field = fieldMap[String(rawField || "")] || (rawField ? String(rawField) : "");
        return field ? `${field}: ${msg}` : msg;
      })
      .filter(Boolean);
    return messages.join("\n");
  }

  if (typeof d === "object") {
    const message = (d as any).message;
    if (typeof message === "string" && message.trim()) return translateMessage(message);
    return "Произошла ошибка";
  }

  return translateMessage(String(d));
}

