import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import "./styles.css";
import mailruLogo from "./assets/mailru.svg";
import yandexLogo from "./assets/yandex.svg";
import vkLogo from "./assets/vk.svg";

const STORAGE_KEY = "tms_token";
const TASK_ACCESS_STORAGE_KEY = "tms_task_access";

function withBasePath(path) {
  const base = String(import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  const cleanPath = `/${String(path || "").replace(/^\/+/, "")}`;
  return base ? `${base}${cleanPath}` : cleanPath;
}

const initialTaskForm = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  due_date: "",
};

const kanbanStatuses = ["todo", "in_progress", "done"];
const TASK_COLOR_OPTIONS = ["red", "orange", "yellow", "green", "blue", "purple", "gray"];

function BackgroundShapes() {
  return (
    <>
      <div className="bg-shape bg-shape-a" />
      <div className="bg-shape bg-shape-b" />
    </>
  );
}

function FloatingBrand() {
  return (
    <div className="auth-brand">
      <div className="auth-logo" aria-label="Ticklt logo">
        <svg className="auth-logo-check" viewBox="0 0 64 64" role="img" aria-hidden="true">
          <path
            d="M18 33l9 9 19-19"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <p>Ticklt</p>
    </div>
  );
}

function normalizeDueDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const oh = String(Math.floor(abs / 60)).padStart(2, "0");
  const om = String(abs % 60).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mi}:${ss}.${ms}${sign}${oh}:${om}`;
}

function toDateTimeLocalValue(date) {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function formatMonthTitleRu(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase());
}

function parseTimeToMinutes(value) {
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatDayMonthRu(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const parts = d
    .toLocaleDateString("ru-RU", { day: "numeric", month: "long" })
    .split(" ")
    .filter(Boolean);
  return parts.join(" ");
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function normalizeTimeString(value, fallback) {
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return fallback;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return fallback;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

function formatFileSize(bytesValue) {
  const n = Number(bytesValue);
  if (!Number.isFinite(n) || n < 0) return "";
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} КБ`;
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatDueDate(value) {
  if (!value) return "Без дедлайна";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Без дедлайна";
  return date.toLocaleString("ru-RU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapStatus(status) {
  if (status === "todo") return "To Do";
  if (status === "in_progress") return "In Progress";
  return "Done";
}

function mapPriority(priority) {
  if (priority === "low") return "Low";
  if (priority === "medium") return "Medium";
  return "High";
}

const TASK_WORKFLOW_OPTIONS = [
  { id: "not_started", label: "Не началось" },
  { id: "in_progress", label: "В работе" },
  { id: "postponed", label: "Отложено" },
  { id: "cancelled", label: "Отменено" },
  { id: "note", label: "Заметка" },
];

function formatTodayLabel() {
  const weekday = new Date().toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", "");
  return `Сегодня, ${weekday}`;
}

function formatDateWithWeekday(date) {
  if (!date) return "";
  const dayMonth = date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  const weekday = date.toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", "");
  return `${dayMonth}, ${weekday}`;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameDay(left, right) {
  if (!left || !right) return false;
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

function formatInboxDueMeta(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const today = startOfDay(new Date());
  const d = startOfDay(date);
  const hm = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  if (isSameDay(d, today)) {
    const isMidnight = date.getHours() === 0 && date.getMinutes() === 0;
    return isMidnight ? "Сегодня" : `Сегодня, ${hm}`;
  }
  const datePart = date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const timePart = date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const isMidnight = date.getHours() === 0 && date.getMinutes() === 0;
  return isMidnight ? datePart : `${datePart}, ${timePart}`;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMonthTitle(date) {
  const text = date.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", "");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function removeCyrillic(value) {
  return String(value || "").replace(/[А-Яа-яЁё]/g, "");
}

function isValidEmail(value) {
  const email = String(value || "").trim();
  if (!email) return false;
  if (/[А-Яа-яЁё]/.test(email)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function decodeJwtPayload(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const json = window.atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function deriveOwnerIdentity(token, profile) {
  const profileEmail = String(profile?.email || "").trim().toLowerCase();
  const profileName = String(profile?.full_name || "").trim();
  if (isValidEmail(profileEmail)) {
    return { fullName: profileName || profileEmail.split("@")[0], email: profileEmail };
  }
  const payload = decodeJwtPayload(token);
  const email = String(payload?.email || "").trim().toLowerCase();
  const fallbackEmail = "owner@ticklt.local";
  const ownerEmail = isValidEmail(email) ? email : fallbackEmail;
  const rawName = String(payload?.full_name || payload?.name || "").trim();
  const fallbackName = ownerEmail.split("@")[0] || "Владелец";
  const fullName = rawName || `${fallbackName.charAt(0).toUpperCase()}${fallbackName.slice(1)}`;
  return { fullName, email: ownerEmail };
}

function createMemberId(email) {
  return String(email || "").trim().toLowerCase();
}

function getNameInitials(value) {
  const parts = String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return "??";
  return parts.map((part) => part.charAt(0).toUpperCase()).join("");
}

function formatLastSeen(value) {
  if (!value) return "недавно";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "недавно";
  const now = Date.now();
  const diffMs = Math.max(0, now - date.getTime());
  const minutes = Math.floor(diffMs / (1000 * 60));
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatApiError(detail) {
  function translateMessage(message) {
    const text = String(message || "");
    const lower = text.toLowerCase();

    if (lower.includes("invalid email or password")) return "Неверный пароль";
    if (lower.includes("user with this email already exists")) return "Пользователь с таким email уже существует";
    if (lower.includes("internal server error")) return "Внутренняя ошибка сервера";
    if (lower.includes("unknown error")) return "Произошла ошибка";
    if (lower.includes("string should have at least")) return "Слишком короткое значение";
    if (lower.includes("value is not a valid email address")) return "Неверный формат email";

    return text;
  }

  if (!detail) return "Произошла ошибка";
  if (typeof detail === "string") return translateMessage(detail);
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const location = Array.isArray(item.loc) ? item.loc.join(" -> ") : "field";
          const fieldMap = {
            email: "email",
            password: "пароль",
            body: "данные",
          };
          const rawField = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : "field";
          const field = fieldMap[rawField] || rawField;
          return `${field}: ${translateMessage(item.msg || "Некорректное значение")}`;
        }
        return "Ошибка валидации";
      })
      .join("; ");
  }
  if (typeof detail === "object") {
    if (detail.message) return translateMessage(detail.message);
    return JSON.stringify(detail);
  }
  return translateMessage(String(detail));
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(STORAGE_KEY);
      window.location.assign(withBasePath("/login"));
    }
    throw new Error(formatApiError(payload.detail) || `HTTP ${response.status}`);
  }
  return payload;
}

async function authRequest(path, token, options = {}) {
  if (!token) {
    localStorage.removeItem(STORAGE_KEY);
    window.location.assign(withBasePath("/login"));
    throw new Error("Нужна авторизация");
  }
  return request(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
}

async function authRequestForm(path, token, formData, options = {}) {
  if (!token) {
    localStorage.removeItem(STORAGE_KEY);
    window.location.assign(withBasePath("/login"));
    throw new Error("Нужна авторизация");
  }
  const response = await fetch(path, {
    method: options.method || "POST",
    body: formData,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(STORAGE_KEY);
      window.location.assign(withBasePath("/login"));
    }
    throw new Error(formatApiError(payload.detail) || `HTTP ${response.status}`);
  }
  return payload;
}

function AuthLayout({ title, subtitle, children, showSocial = true, showBack = false, onBack }) {
  return (
    <main className="auth-shell">
      {showBack && (
        <div className="password-back-wrap">
          <button type="button" className="password-back" onClick={onBack} aria-label="Назад">
            <svg className="back-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
              <path
                d="M15 5l-7 7 7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      )}
      <div className="auth-frame">
        <section className="panel auth-box">
          <h1 className="auth-title">{title}</h1>
          <p className="subtitle auth-subtitle">{subtitle}</p>
          {children}

          {showSocial && (
            <>
              <div className="auth-divider"><span>или</span></div>

              <div className="social-grid">
                <div className="btn btn-continue social-btn social-btn-disabled" role="img" aria-label="Mail.ru недоступно">
                  <span className="social-icon mail" aria-hidden="true">
                    <img src={mailruLogo} alt="" />
                  </span>
                  <span>Продолжить с Mail.ru</span>
                </div>
                <div className="btn btn-continue social-btn social-btn-disabled" role="img" aria-label="Яндекс недоступно">
                  <span className="social-icon yandex" aria-hidden="true">
                    <img src={yandexLogo} alt="" />
                  </span>
                  <span>Продолжить с Яндекс</span>
                </div>
                <div className="btn btn-continue social-btn social-btn-disabled" role="img" aria-label="VK недоступно">
                  <span className="social-icon vk" aria-hidden="true">
                    <img src={vkLogo} alt="" />
                  </span>
                  <span>Продолжить с VK</span>
                </div>
              </div>
            </>
          )}
        </section>

        <p className="auth-legal">
          Продолжая, вы соглашаетесь с <Link to="/offer">публичной офертой</Link> и{" "}
          <Link to="/privacy">политикой конфиденциальности</Link>.
        </p>
      </div>
    </main>
  );
}

function LegalLayout({ title, children }) {
  return (
    <main className="auth-shell">
      <div className="bg-shape bg-shape-a" />
      <div className="bg-shape bg-shape-b" />
      <section className="panel legal-box">
        <h1 className="auth-title">{title}</h1>
        <div className="legal-content">{children}</div>
        <p className="legal-back"><Link to="/login">Назад к авторизации</Link></p>
      </section>
    </main>
  );
}

function OfferPage() {
  return (
    <LegalLayout title="Публичная оферта">
      <p>Настоящий документ является предложением использовать сервис Ticklt на условиях, изложенных ниже.</p>
      <p>Продолжая использование сервиса, вы подтверждаете согласие с правилами использования, обработкой данных и условиями доступа к функциональности.</p>
      <p>Администрация вправе обновлять условия оферты. Актуальная версия всегда доступна на этой странице.</p>
    </LegalLayout>
  );
}

function PrivacyPage() {
  return (
    <LegalLayout title="Политика конфиденциальности">
      <p>Ticklt обрабатывает только данные, необходимые для регистрации, входа и работы с задачами.</p>
      <p>Мы не передаем персональные данные третьим лицам, за исключением случаев, предусмотренных законодательством.</p>
      <p>Вы можете запросить удаление аккаунта и связанных данных, обратившись к администратору сервиса.</p>
    </LegalLayout>
  );
}

function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email] = useState(searchParams.get("email") || "");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await request("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setDone(true);
    } catch (err) {
      setError(err.message || "Не удалось отправить ссылку");
    }
  }

  return (
    <AuthLayout
      title="Восстановление пароля"
      subtitle="Проверьте email и отправьте запрос на восстановление."
      showSocial={false}
      showBack
      onBack={() => navigate("/login")}
    >
      <form className="task-form" onSubmit={submit}>
        <label className="icon-input icon-input-disabled" aria-label="Адрес электронной почты">
          <span className="icon-input-mark" aria-hidden="true">✉</span>
          <input className="icon-input-control" type="email" value={email} disabled />
        </label>
        <button type="submit" className="btn btn-primary btn-continue" disabled={!email.trim() || done}>
          Отправить ссылку
        </button>
      </form>
      {error && <p className="error auth-error">{error}</p>}
      {done && (
        <p className="hint success-message">
          Если такой аккаунт существует, вам будет отправлена ссылка на восстановление пароля.
        </p>
      )}
    </AuthLayout>
  );
}

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [token] = useState(searchParams.get("token") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const timerId = setTimeout(() => {
      navigate("/login");
    }, 5000);
    return () => clearTimeout(timerId);
  }, [done, navigate]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("Ссылка для восстановления недействительна или истекла");
      return;
    }
    if (password.trim().length < 8) {
      setError("Пароль должен содержать не менее 8 символов");
      return;
    }
    try {
      await request("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token,
          password,
        }),
      });
      setDone(true);
    } catch (err) {
      setError(err.message || "Не удалось обновить пароль");
    }
  }

  return (
    <AuthLayout
      title="Новый пароль"
      subtitle="Придумайте новый пароль для аккаунта."
      showSocial={false}
      showBack
      onBack={() => navigate("/login")}
    >
      <form className="task-form" onSubmit={submit} noValidate>
        <label className={`icon-input ${error ? "icon-input-error" : ""}`} aria-label="Пароль">
          <span className="icon-input-mark" aria-hidden="true">
            <svg className="field-lock-icon" viewBox="0 0 24 24" role="img">
              <path d="M8 10V8a4 4 0 1 1 8 0v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <rect x="6" y="10" width="12" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
          <input
            className="icon-input-control"
            type={showPassword ? "text" : "password"}
            placeholder="Новый пароль*"
            value={password}
            onChange={(e) => {
              setPassword(removeCyrillic(e.target.value));
              if (error) setError("");
            }}
          />
          <button
            type="button"
            className="password-eye"
            onClick={() => setShowPassword((value) => !value)}
            aria-label="Показать или скрыть пароль"
          >
            {showPassword ? (
              <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            ) : (
              <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M4 4l16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </label>
        {error && <p className="error auth-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-continue" disabled={!password.trim() || done}>
          Сохранить пароль
        </button>
      </form>
      {done && <p className="hint success-message">Пароль успешно обновлен. Теперь вы можете войти в аккаунт.</p>}
    </AuthLayout>
  );
}

function LoginPage({ onAuth }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState("email");
  const [showPassword, setShowPassword] = useState(false);
  const [emailInvalidLocked, setEmailInvalidLocked] = useState(false);
  const [passwordInvalidLocked, setPasswordInvalidLocked] = useState(false);

  useEffect(() => {
    const emailFromUrl = searchParams.get("email");
    if (emailFromUrl) setEmail(emailFromUrl);
  }, [searchParams]);

  function handleEmailChange(nextValue) {
    const cleaned = removeCyrillic(nextValue);
    setEmail(cleaned);
    if (error) setError("");
    if (emailInvalidLocked) setEmailInvalidLocked(false);
  }

  function handlePasswordChange(nextValue) {
    const cleaned = removeCyrillic(nextValue);
    setPassword(cleaned);
    if (error) setError("");
    if (passwordInvalidLocked) setPasswordInvalidLocked(false);
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (step === "email") {
      if (!email.trim()) {
        setError("Введите email");
        return;
      }
      if (!isValidEmail(email)) {
        setError("Некорректный email");
        setEmailInvalidLocked(true);
        return;
      }
      try {
        const check = await request("/auth/check-email", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        if (check?.exists === true) {
          setStep("password");
        } else if (check?.exists === false) {
          navigate(`/register?email=${encodeURIComponent(email)}`);
        } else {
          setError("Не удалось проверить аккаунт. Попробуйте еще раз.");
        }
      } catch (err) {
        setError(err.message || "Не удалось проверить аккаунт. Попробуйте еще раз.");
      }
      return;
    }

    if (!password.trim()) {
      setError("Введите пароль");
      setPasswordInvalidLocked(true);
      return;
    }

    try {
      const data = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onAuth(data.access_token);
      navigate("/app");
    } catch (err) {
      const message = String(err.message || "");
      if (message.toLowerCase().includes("пароль: слишком короткое значение")) {
        setError("Неверный пароль");
      } else {
        setError(message);
      }
      setPasswordInvalidLocked(true);
    }
  }

  return (
    <>
      {step === "email" ? (
        <AuthLayout
          title="Введите адрес электронной почты"
          subtitle="Вы будете перенаправлены на экран входа, если у вас уже есть аккаунт, или на экран регистрации, если вы новый пользователь."
        >
          <form className="task-form auth-email-form" onSubmit={submit} noValidate>
            <label className={`icon-input ${error ? "icon-input-error" : ""}`} aria-label="Адрес электронной почты">
              <span className="icon-input-mark" aria-hidden="true">✉</span>
              <input
                className="icon-input-control"
                type="text"
                inputMode="email"
                autoComplete="email"
                placeholder="Адрес электронной почты"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
              />
              {email && (
                <button
                  type="button"
                  className="icon-input-clear"
                  onClick={() => setEmail("")}
                  aria-label="Очистить email"
                >
                  ×
                </button>
              )}
            </label>
            {error && <p className="error auth-error">{error}</p>}
            <button type="submit" className="btn btn-primary btn-continue" disabled={emailInvalidLocked}>
              Продолжить
            </button>
          </form>
        </AuthLayout>
      ) : (
        <main className="auth-shell auth-shell-password">
          <div className="password-back-wrap">
            <button
              type="button"
              className="password-back"
              onClick={() => {
                setError("");
                setPasswordInvalidLocked(false);
                setStep("email");
              }}
              aria-label="Назад"
            >
              <svg className="back-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path
                  d="M15 5l-7 7 7 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          <div className="auth-frame password-frame">
            <section className="panel auth-box password-panel">
              <h1 className="auth-title">С возвращением!</h1>
              <p className="subtitle auth-subtitle">Введите пароль для входа в аккаунт.</p>

              <form className="task-form" onSubmit={submit} noValidate>
                <label className="icon-input icon-input-disabled" aria-label="Адрес электронной почты">
                  <span className="icon-input-mark" aria-hidden="true">✉</span>
                  <input className="icon-input-control" type="email" value={email} disabled />
                </label>
                <div className={`password-row icon-input ${error ? "icon-input-error" : ""}`} aria-label="Пароль">
                  <span className="icon-input-mark" aria-hidden="true">
                    <svg className="field-lock-icon" viewBox="0 0 24 24" role="img">
                      <path
                        d="M8 10V8a4 4 0 1 1 8 0v2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <rect
                        x="6"
                        y="10"
                        width="12"
                        height="10"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    </svg>
                  </span>
                  <input
                    className="icon-input-control"
                    type={showPassword ? "text" : "password"}
                    placeholder="Пароль*"
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-eye"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label="Показать или скрыть пароль"
                  >
                    {showPassword ? (
                      <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <path
                          d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                      </svg>
                    ) : (
                      <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <path
                          d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path
                          d="M4 4l16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </button>
                </div>
                {error && <p className="error auth-error">{error}</p>}
                <button
                  type="submit"
                  className="btn btn-primary btn-continue"
                  disabled={passwordInvalidLocked || !password.trim()}
                >
                  Войти
                </button>
              </form>
              <p className="forgot-link">
                <Link to={`/forgot-password?email=${encodeURIComponent(email)}`}>Забыли пароль?</Link>
              </p>
            </section>
          </div>
        </main>
      )}
    </>
  );
}

function RegisterPage({ onAuth }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite") || "";
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [inviteResolved, setInviteResolved] = useState(false);

  useEffect(() => {
    let active = true;
    async function resolveInvite() {
      if (!inviteToken) return;
      try {
        const data = await request(`/auth/invites/resolve?token=${encodeURIComponent(inviteToken)}`, { method: "GET" });
        if (!active) return;
        setEmail(String(data.email || ""));
        setFullName(String(data.full_name || ""));
        setInviteResolved(true);
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    resolveInvite();
    return () => { active = false; };
  }, [inviteToken]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setNameError("");
    setPasswordError("");

    if (fullName.trim().length < 2) {
      setNameError("Длина имени не может быть меньше 2 символов");
      return;
    }

    if (password.trim().length < 8) {
      setPasswordError("Пароль должен содержать не менее 8 символов");
      return;
    }

    try {
      const data = inviteToken
        ? await request("/auth/invites/register", {
          method: "POST",
          body: JSON.stringify({
            token: inviteToken,
            marketing_consent: consent,
            password,
          }),
        })
        : await request("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email,
            full_name: fullName.trim(),
            marketing_consent: consent,
            password,
          }),
        });
      onAuth(data.access_token);
      navigate("/app");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthLayout
      title="Добро пожаловать!"
      subtitle="Заполните простую форму и откройте все возможности приложения."
      showSocial={false}
      showBack
      onBack={() => navigate("/login")}
    >
      <form className="task-form" onSubmit={submit}>
        <label className="icon-input icon-input-disabled" aria-label="Адрес электронной почты">
          <span className="icon-input-mark" aria-hidden="true">✉</span>
          <input
            className="icon-input-control"
            type="email"
            placeholder="Адрес электронной почты"
            value={email}
            disabled
          />
        </label>
        <label className={`icon-input ${nameError ? "icon-input-error" : ""}`} aria-label="Полное имя">
          <span className="icon-input-mark" aria-hidden="true">
            <svg className="field-user-icon" viewBox="0 0 24 24" role="img">
              <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path
                d="M5 19c.7-3 3.1-4.8 7-4.8s6.3 1.8 7 4.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <input
            className="icon-input-control"
            type="text"
            placeholder="Полное имя*"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (nameError) setNameError("");
            }}
            required
            disabled={Boolean(inviteToken) && inviteResolved}
          />
        </label>
        {nameError && <p className="error auth-error name-error">{nameError}</p>}
        <div className="password-row">
          <label className={`icon-input ${passwordError ? "icon-input-error" : ""}`} aria-label="Пароль">
            <span className="icon-input-mark" aria-hidden="true">
              <svg className="field-lock-icon" viewBox="0 0 24 24" role="img">
                <path
                  d="M8 10V8a4 4 0 1 1 8 0v2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect
                  x="6"
                  y="10"
                  width="12"
                  height="10"
                  rx="2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </span>
            <input
              className="icon-input-control"
              type={showPassword ? "text" : "password"}
              placeholder="Пароль*"
              value={password}
              onChange={(e) => {
                setPassword(removeCyrillic(e.target.value));
                if (passwordError) setPasswordError("");
              }}
            />
            <button
              type="button"
              className="password-eye"
              onClick={() => setShowPassword((value) => !value)}
              aria-label="Показать или скрыть пароль"
            >
              {showPassword ? (
                <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path
                    d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              ) : (
                <svg className="eye-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path
                    d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path
                    d="M4 4l16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </label>
        </div>
        {passwordError && <p className="error auth-error">{passwordError}</p>}
        <label className="consent-row">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Я соглашаюсь получать информационные и рекламные сообщения.</span>
        </label>
        <button
          type="submit"
          className="btn btn-accent btn-continue"
          disabled={!email.trim() || !fullName.trim() || !password.trim() || !consent}
        >
          Создать аккаунт
        </button>
      </form>
      {error && <p className="error auth-error">{error}</p>}
    </AuthLayout>
  );
}

function TaskCard({ task, onToggle, onDelete, draggable = false, onDragStart }) {
  return (
    <article className="task-card" draggable={draggable} onDragStart={onDragStart}>
      <div className="task-top">
        <h3 className="task-title">{task.title}</h3>
        <span className={`badge status ${task.status}`}>{mapStatus(task.status)}</span>
      </div>
      <p className="task-desc">{task.description || "Без описания"}</p>
      <div className="meta-row">
        <span className={`badge priority ${task.priority}`}>Priority: {mapPriority(task.priority)}</span>
        <span className="due">Дедлайн: {formatDueDate(task.due_date)}</span>
      </div>
      <div className="actions">
        <button className="btn btn-small btn-ghost" onClick={() => onToggle(task)}>
          Сменить статус
        </button>
        <button className="btn btn-small btn-danger" onClick={() => onDelete(task.id)}>
          Удалить
        </button>
      </div>
    </article>
  );
}

function TasksPage({ token, onLogout }) {
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const ownerFromToken = useMemo(
    () => deriveOwnerIdentity(token, currentUserProfile),
    [token, currentUserProfile],
  );
  const ownerMemberId = useMemo(() => createMemberId(ownerFromToken.email), [ownerFromToken.email]);
  const [tasks, setTasks] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [taskSortOrder, setTaskSortOrder] = useState("asc"); // asc | desc
  const [isTopFilterOpen, setIsTopFilterOpen] = useState(false);
  const [isTopSortOpen, setIsTopSortOpen] = useState(false);
  const [isTopMoreOpen, setIsTopMoreOpen] = useState(false);
  const [form, setForm] = useState(initialTaskForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState("list");
  const [dragTaskId, setDragTaskId] = useState(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickColor, setQuickColor] = useState("");
  const [isQuickFilesPopoverOpen, setIsQuickFilesPopoverOpen] = useState(false);
  const [quickFiles, setQuickFiles] = useState([]);
  const [isQuickColorOpen, setIsQuickColorOpen] = useState(false);
  const [quickDueDate, setQuickDueDate] = useState(null); // Date | null
  const [quickDateSelection, setQuickDateSelection] = useState(null); // { type, date, rangeStart, rangeEnd, startTime, endTime } | null
  const [quickDateAutoDisabled, setQuickDateAutoDisabled] = useState(false);
  const [quickAssigneeEmployeeIds, setQuickAssigneeEmployeeIds] = useState([]);
  const [quickProjectId, setQuickProjectId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalDescription, setModalDescription] = useState("");
  const [modalFiles, setModalFiles] = useState([]);
  const [modalExistingAttachments, setModalExistingAttachments] = useState([]);
  const [modalDueDate, setModalDueDate] = useState(null); // Date | null
  const [modalDateSelection, setModalDateSelection] = useState(null); // { type, date, rangeStart, rangeEnd, startTime, endTime } | null
  const [modalColor, setModalColor] = useState("");
  const [isModalColorOpen, setIsModalColorOpen] = useState(false);
  const [modalTagsDraft, setModalTagsDraft] = useState("");
  const [modalAssigneeEmployeeIds, setModalAssigneeEmployeeIds] = useState([]);
  const [modalProjectId, setModalProjectId] = useState(null);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState("quick"); // quick | modal | row
  const [showEmployeePicker, setShowEmployeePicker] = useState(false);
  const [employeePickerTarget, setEmployeePickerTarget] = useState("quick"); // quick | modal | row
  const [employeePickerAnchor, setEmployeePickerAnchor] = useState(null); // { top: number, left: number } | null
  const [employeePickerDraftIds, setEmployeePickerDraftIds] = useState([]);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [projectPickerTarget, setProjectPickerTarget] = useState("quick"); // quick | modal
  const [projectPickerAnchor, setProjectPickerAnchor] = useState(null); // { top: number, left: number } | null
  const [projectPickerDraftId, setProjectPickerDraftId] = useState(null);
  const [datePickerTab, setDatePickerTab] = useState("date"); // date | period
  const [datePickerAnchor, setDatePickerAnchor] = useState(null); // { top: number, left: number } | null
  const [datePickerMonth, setDatePickerMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [datePickerDate, setDatePickerDate] = useState(() => startOfDay(new Date()));
  const [datePickerRangeStart, setDatePickerRangeStart] = useState(() => startOfDay(new Date()));
  const [datePickerRangeEnd, setDatePickerRangeEnd] = useState(() => startOfDay(new Date()));
  const [datePickerIntervalEnabled, setDatePickerIntervalEnabled] = useState(false);
  const [datePickerStartTime, setDatePickerStartTime] = useState("09:00");
  const [datePickerEndTime, setDatePickerEndTime] = useState("10:00");
  const [timeRailWidth, setTimeRailWidth] = useState(300);
  const [isTimeRailOpen, setIsTimeRailOpen] = useState(true);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [currentSection, setCurrentSection] = useState("tasks");
  const [taskView, setTaskView] = useState("today");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [boards, setBoards] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [activeBoard, setActiveBoard] = useState(null);
  const [boardsLoading, setBoardsLoading] = useState(false);
  const [boardsError, setBoardsError] = useState("");
  const [projectsError, setProjectsError] = useState("");
  const [boardsSearch, setBoardsSearch] = useState("");
  const [boardsFilter, setBoardsFilter] = useState("all"); // all | with_description | without_description
  const [isBoardsSearchOpen, setIsBoardsSearchOpen] = useState(false);
  const [isBoardsPeopleOpen, setIsBoardsPeopleOpen] = useState(false);
  const [isBoardsFilterOpen, setIsBoardsFilterOpen] = useState(false);
  const [isBoardsSettingsOpen, setIsBoardsSettingsOpen] = useState(false);
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [columnForm, setColumnForm] = useState({ title: "" });
  const [columnFormError, setColumnFormError] = useState("");
  const [showCardModal, setShowCardModal] = useState(false);
  const [cardDraft, setCardDraft] = useState({ id: null, column_id: null, title: "", description: "" });
  const [cardFormError, setCardFormError] = useState("");
  const [draggedBoardCardId, setDraggedBoardCardId] = useState(null);
  const [isEditingBoardName, setIsEditingBoardName] = useState(false);
  const [boardNameDraft, setBoardNameDraft] = useState("");
  const [showAddBoardModal, setShowAddBoardModal] = useState(false);
  const [boardForm, setBoardForm] = useState({ name: "" });
  const [boardFormError, setBoardFormError] = useState("");
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: "", parentId: null });
  const [projectFormError, setProjectFormError] = useState("");
  const [projectEditId, setProjectEditId] = useState(null);
  const [projectMenuId, setProjectMenuId] = useState(null);
  const [toast, setToast] = useState(null); // { message: string }
  const [labelPresets, setLabelPresets] = useState([]);
  const [colorPresets, setColorPresets] = useState([]);
  const [showLabelPresetModal, setShowLabelPresetModal] = useState(false);
  const [showColorPresetModal, setShowColorPresetModal] = useState(false);
  const [labelPresetDraft, setLabelPresetDraft] = useState({ id: null, name: "", color: "blue" });
  const [colorPresetDraft, setColorPresetDraft] = useState({ id: null, name: "", color: "blue" });
  const [taskMetaError, setTaskMetaError] = useState("");
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [labelPickerTarget, setLabelPickerTarget] = useState("quick");
  const [labelPickerAnchor, setLabelPickerAnchor] = useState(null);
  const [labelPickerDraftNames, setLabelPickerDraftNames] = useState([]);
  const [quickTagNames, setQuickTagNames] = useState([]);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(300);
  const quickFileInputRef = useRef(null);
  const [isResizingTimeRail, setIsResizingTimeRail] = useState(false);
  const [nowLineTop, setNowLineTop] = useState(0);
  const timeRailRef = useRef(null);
  const [isScheduleSelecting, setIsScheduleSelecting] = useState(false);
  const [scheduleSelection, setScheduleSelection] = useState(null); // { startIndex, endIndex }
  const scheduleStartIndexRef = useRef(null);
  const projectMenuRef = useRef(null);
  const [teamSearch, setTeamSearch] = useState("");
  const [teamNotice, setTeamNotice] = useState("");
  const [departments, setDepartments] = useState([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("all"); // "all" | department id (string)
  const [defaultDepartmentId, setDefaultDepartmentId] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState("owner"); // owner | admin | member
  const [showAddDepartmentModal, setShowAddDepartmentModal] = useState(false);
  const [departmentForm, setDepartmentForm] = useState({ name: "" });
  const [departmentFormError, setDepartmentFormError] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [isEditingMemberName, setIsEditingMemberName] = useState(false);
  const [memberNameDraft, setMemberNameDraft] = useState("");
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({ fullName: "", email: "" });
  const [employeeFormError, setEmployeeFormError] = useState("");
  const [taskWorkflowMenuTaskId, setTaskWorkflowMenuTaskId] = useState(null);
  const [taskRowMoreMenuTaskId, setTaskRowMoreMenuTaskId] = useState(null);
  const [rowPickerTaskId, setRowPickerTaskId] = useState(null);
  const [inboxReorderDragId, setInboxReorderDragId] = useState(null);
  const [inboxDragOverTaskId, setInboxDragOverTaskId] = useState(null);
  const [createSubtaskParentId, setCreateSubtaskParentId] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [taskAccessMap, setTaskAccessMap] = useState(() => {
    try {
      const raw = localStorage.getItem(TASK_ACCESS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });

  const filteredTasks = useMemo(() => {
    if (filterStatus === "all") return tasks;
    return tasks.filter((task) => task.status === filterStatus);
  }, [tasks, filterStatus]);

  const groupedTasks = useMemo(() => {
    return {
      todo: tasks.filter((task) => task.status === "todo"),
      in_progress: tasks.filter((task) => task.status === "in_progress"),
      done: tasks.filter((task) => task.status === "done"),
    };
  }, [tasks]);

  const todayDate = useMemo(() => startOfDay(new Date()), []);
  const todayKey = useMemo(() => dateKey(todayDate), [todayDate]);
  const selectedKey = useMemo(() => (selectedDate ? dateKey(selectedDate) : todayKey), [selectedDate, todayKey]);

  const taskDateKeys = useMemo(() => {
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const keys = new Set();
    tasks.forEach((task) => {
      if (task.due_date) {
        const parsed = new Date(task.due_date);
        if (!Number.isNaN(parsed.getTime())) keys.add(dateKey(startOfDay(parsed)));
        return;
      }
      if (task.parent_task_id) {
        const parent = taskById.get(task.parent_task_id);
        if (parent?.due_date) {
          const parsed = new Date(parent.due_date);
          if (!Number.isNaN(parsed.getTime())) keys.add(dateKey(startOfDay(parsed)));
        }
      }
    });
    return keys;
  }, [tasks]);

  const miniMonthTitle = useMemo(() => formatMonthTitle(calendarMonth), [calendarMonth]);
  const miniCalendarCells = useMemo(() => {
    const cells = [];
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const shift = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    for (let i = 0; i < 42; i += 1) {
      let day;
      let inMonth = true;
      if (i < shift) {
        day = prevMonthDays - shift + i + 1;
        inMonth = false;
      } else {
        const currentDay = i - shift + 1;
        if (currentDay <= daysInMonth) {
          day = currentDay;
        } else {
          day = currentDay - daysInMonth;
          inMonth = false;
        }
      }
      const date = new Date(year, month + (inMonth ? 0 : (i < shift ? -1 : 1)), day);
      cells.push({ date, inMonth });
    }
    return cells;
  }, [calendarMonth]);

  const visibleTasks = useMemo(() => {
    const taskById = new Map(tasks.map((t) => [t.id, t]));

    const calendarDayKeyForTask = (task) => {
      if (task.due_date) {
        const parsed = new Date(task.due_date);
        if (Number.isNaN(parsed.getTime())) return null;
        return dateKey(startOfDay(parsed));
      }
      if (task.parent_task_id) {
        const parent = taskById.get(task.parent_task_id);
        if (parent?.due_date) {
          const parsed = new Date(parent.due_date);
          if (Number.isNaN(parsed.getTime())) return null;
          return dateKey(startOfDay(parsed));
        }
      }
      return null;
    };

    const effectiveDueMs = (task) => {
      if (task.due_date) {
        const t = new Date(task.due_date).getTime();
        return Number.isNaN(t) ? 0 : t;
      }
      const parent = task.parent_task_id ? taskById.get(task.parent_task_id) : null;
      if (parent?.due_date) {
        const t = new Date(parent.due_date).getTime();
        return Number.isNaN(t) ? 0 : t;
      }
      return 0;
    };

    const applySortAndFilter = (list) => {
      const statusFiltered = filterStatus === "all" ? list : list.filter((task) => task.status === filterStatus);
      const sorted = [...statusFiltered].sort((a, b) => {
        const ao = Number(a.sort_order) || 0;
        const bo = Number(b.sort_order) || 0;
        if (ao !== bo) return ao - bo;
        return b.id - a.id;
      });
      return taskSortOrder === "asc" ? sorted : sorted.reverse();
    };
    if (taskView === "inbox") {
      return applySortAndFilter(tasks.filter((task) => task.section === "inbox"));
    }
    if (taskView === "overdue") {
      const now = Date.now();
      return applySortAndFilter(
        tasks.filter((task) => {
          if (task.status === "done") return false;
          if (task.due_date) {
            const t = new Date(task.due_date).getTime();
            if (!Number.isNaN(t) && t < now) return true;
          }
          if (task.parent_task_id) {
            const parent = taskById.get(task.parent_task_id);
            if (parent && parent.status !== "done" && parent.due_date) {
              const pt = new Date(parent.due_date).getTime();
              if (!Number.isNaN(pt) && pt < now) return true;
            }
          }
          return false;
        }),
      );
    }
    if (taskView === "date") {
      return applySortAndFilter(
        tasks.filter((task) => calendarDayKeyForTask(task) === selectedKey),
      );
    }
    return applySortAndFilter(
      tasks.filter((task) => calendarDayKeyForTask(task) === todayKey),
    );
  }, [tasks, taskView, selectedKey, todayKey, filterStatus, taskSortOrder]);

  const tasksForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const dayKey = (task) => {
      if (task.due_date) {
        const parsed = new Date(task.due_date);
        if (Number.isNaN(parsed.getTime())) return null;
        return dateKey(startOfDay(parsed));
      }
      if (task.parent_task_id) {
        const parent = taskById.get(task.parent_task_id);
        if (parent?.due_date) {
          const parsed = new Date(parent.due_date);
          if (Number.isNaN(parsed.getTime())) return null;
          return dateKey(startOfDay(parsed));
        }
      }
      return null;
    };
    const sortMs = (task) => {
      if (task.due_date) {
        const t = new Date(task.due_date).getTime();
        return Number.isNaN(t) ? 0 : t;
      }
      const parent = task.parent_task_id ? taskById.get(task.parent_task_id) : null;
      if (parent?.due_date) {
        const t = new Date(parent.due_date).getTime();
        return Number.isNaN(t) ? 0 : t;
      }
      return 0;
    };
    return tasks
      .filter((task) => dayKey(task) === selectedKey)
      .sort((a, b) => sortMs(a) - sortMs(b));
  }, [tasks, selectedDate, selectedKey]);

  const taskTitle = useMemo(() => {
    if (taskView === "inbox") return "Входящие";
    if (taskView === "overdue") return "Просрочено";
    if (taskView === "date" && selectedDate) {
      return formatDateWithWeekday(selectedDate);
    }
    return formatTodayLabel();
  }, [taskView, selectedDate]);

  const filteredTeamMembers = useMemo(() => {
    const query = teamSearch.trim().toLowerCase();
    const base = teamMembers.filter((member) => ["owner", "admin", "member"].includes(member.role));

    const departmentFiltered = (() => {
      if (selectedDepartmentId === "all") return base;
      const deptId = Number(selectedDepartmentId);
      if (!Number.isFinite(deptId)) return base;
      return base.filter((member) => member.role === "owner" || member.department_id === deptId);
    })();

    if (!query) return departmentFiltered;
    return departmentFiltered.filter((member) => {
      const fullName = String(member.full_name || "").toLowerCase();
      const email = String(member.email || "").toLowerCase();
      return fullName.includes(query) || email.includes(query);
    });
  }, [teamMembers, teamSearch, selectedDepartmentId]);

  const assignableMembers = useMemo(
    () => teamMembers.filter((member) => member && member.employee_pk),
    [teamMembers],
  );
  const rootProjects = useMemo(
    () => projects.filter((project) => !project.parent_id),
    [projects],
  );
  const favoriteProjects = useMemo(
    () => projects.filter((project) => project.is_favorite),
    [projects],
  );
  const projectChildrenMap = useMemo(() => {
    const map = new Map();
    projects.forEach((project) => {
      if (!project.parent_id) return;
      const key = String(project.parent_id);
      const list = map.get(key) || [];
      list.push(project);
      map.set(key, list);
    });
    return map;
  }, [projects]);
  const projectPickerOptions = useMemo(() => {
    const options = [];
    const appendChildren = (parentId, level) => {
      const children = projectChildrenMap.get(String(parentId)) || [];
      children.forEach((child) => {
        options.push({ id: child.id, name: child.name, level });
        appendChildren(child.id, level + 1);
      });
    };
    rootProjects.forEach((project) => {
      options.push({ id: project.id, name: project.name, level: 0 });
      appendChildren(project.id, 1);
    });
    return options;
  }, [rootProjects, projectChildrenMap]);

  const monthTitle = useMemo(() => formatMonthTitle(calendarMonth), [calendarMonth]);
  const weekDays = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
  const calendarCells = useMemo(() => {
    const cells = [];
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const shift = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    for (let i = 0; i < 42; i += 1) {
      let day;
      let inMonth = true;
      if (i < shift) {
        day = prevMonthDays - shift + i + 1;
        inMonth = false;
      } else {
        const currentDay = i - shift + 1;
        if (currentDay <= daysInMonth) {
          day = currentDay;
        } else {
          day = currentDay - daysInMonth;
          inMonth = false;
        }
      }
      const date = new Date(year, month + (inMonth ? 0 : (i < shift ? -1 : 1)), day);
      cells.push({ date, inMonth });
    }
    return cells;
  }, [calendarMonth]);

  async function loadTasks() {
    setLoading(true);
    setError("");
    try {
      const data = await authRequest("/tasks", token, { method: "GET" });
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [token]);

  async function loadBoards() {
    setBoardsLoading(true);
    setBoardsError("");
    try {
      const data = await authRequest("/boards", token, { method: "GET" });
      let list = Array.isArray(data) ? data : [];
      if (!list.length) {
        const created = await authRequest("/boards", token, {
          method: "POST",
          body: JSON.stringify({ name: "Как работают доски", with_default_columns: true }),
        });
        list = created ? [created] : [];
      }
      setBoards(list);
      setActiveBoardId((prev) => {
        if (prev && list.some((b) => String(b.id) === String(prev))) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setBoardsError(err.message);
    } finally {
      setBoardsLoading(false);
    }
  }

  async function loadProjects() {
    setProjectsError("");
    try {
      const data = await authRequest("/projects", token, { method: "GET" });
      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setProjectsError(err.message);
    }
  }

  async function loadTaskMeta() {
    setTaskMetaError("");
    try {
      const [labelsData, colorsData] = await Promise.all([
        authRequest("/task-meta/labels", token, { method: "GET" }),
        authRequest("/task-meta/colors", token, { method: "GET" }),
      ]);
      setLabelPresets(Array.isArray(labelsData) ? labelsData : []);
      setColorPresets(Array.isArray(colorsData) ? colorsData : []);
    } catch (err) {
      setTaskMetaError(err.message);
    }
  }

  async function loadActiveBoard(boardId) {
    if (!boardId) return;
    setBoardsError("");
    try {
      const data = await authRequest(`/boards/${boardId}`, token, { method: "GET" });
      setActiveBoard(data || null);
    } catch (err) {
      setBoardsError(err.message);
      setActiveBoard(null);
    }
  }

  useEffect(() => {
    loadBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    loadTaskMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (currentSection !== "boards") return;
    if (!activeBoardId) {
      setActiveBoard(null);
      return;
    }
    loadActiveBoard(activeBoardId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSection, activeBoardId, token]);

  useEffect(() => {
    let active = true;
    async function loadCurrentUser() {
      try {
        const profile = await authRequest("/auth/me", token, { method: "GET" });
        if (active) setCurrentUserProfile(profile);
      } catch {
        if (active) setCurrentUserProfile(null);
      }
    }
    loadCurrentUser();
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    const owner = {
      id: ownerMemberId,
      full_name: ownerFromToken.fullName,
      email: ownerFromToken.email,
      role: "owner",
      is_online: true,
      last_seen_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    setTeamMembers((prev) => {
      const prevByEmail = new Map(prev.map((item) => [createMemberId(item.email), item]));
      const next = [owner];
      prev.forEach((item) => {
        if (item.role !== "employee") return;
        if (createMemberId(item.email) === ownerMemberId) return;
        next.push(item);
      });
      // Keep any non-employee synthetic members (if any) after employees list.
      prev.forEach((item) => {
        if (item.role === "owner" || item.role === "employee") return;
        next.push(item);
      });
      // Preserve any extra fields from previous owner (not expected), otherwise overwrite with owner.
      const previousOwner = prevByEmail.get(ownerMemberId);
      if (previousOwner) next[0] = { ...previousOwner, ...owner };
      return next;
    });
  }, [ownerFromToken.email, ownerFromToken.fullName, ownerMemberId]);

  useEffect(() => {
    let active = true;

    async function loadDepartments() {
      try {
        const data = await authRequest("/departments", token, { method: "GET" });
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setDepartments(list);
        const defaultDept = list.find((item) => item && item.is_default);
        setDefaultDepartmentId(defaultDept ? defaultDept.id : null);
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    async function loadEmployees() {
      try {
        const data = await authRequest("/employees", token, { method: "GET" });
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setTeamMembers((prev) => {
          const owner = prev.find((item) => item.role === "owner") || null;
          const prevByEmail = new Map(prev.map((item) => [createMemberId(item.email), item]));
          const ownerRow = list.find((item) => createMemberId(item?.email) === ownerMemberId) || null;
          if (ownerRow && active) {
            setCurrentUserRole(String(ownerRow.role || "owner"));
          }
          const employees = list.map((item) => {
            const email = String(item.email || "").trim().toLowerCase();
            const id = createMemberId(email);
            const previous = prevByEmail.get(id);
            return {
              ...(previous || {}),
              id,
              employee_pk: item.id,
              full_name: item.full_name,
              email,
              role: item.role || "member",
              is_online: Boolean(previous?.is_online),
              last_seen_at: previous?.last_seen_at || item.last_seen_at || null,
              department_id: item.department_id,
              department_name: item.department_name,
              created_at: previous?.created_at || item.created_at || new Date().toISOString(),
            };
          });
          if (!owner) return employees;
          const enrichedOwner = ownerRow ? {
            ...owner,
            employee_pk: ownerRow.id,
            department_id: ownerRow.department_id,
            department_name: ownerRow.department_name,
            role: ownerRow.role || "owner",
          } : owner;
          const others = employees.filter((item) => item.id !== ownerMemberId);
          return [enrichedOwner, ...others];
        });
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    loadDepartments();
    loadEmployees();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const canEditMembers = currentUserRole === "owner" || currentUserRole === "admin";

  useEffect(() => {
    localStorage.setItem(TASK_ACCESS_STORAGE_KEY, JSON.stringify(taskAccessMap));
  }, [taskAccessMap]);

  useEffect(() => {
    if (!tasks.length) return;
    setTaskAccessMap((prev) => {
      let changed = false;
      const next = { ...prev };
      tasks.forEach((task) => {
        const key = String(task.id);
        if (!Array.isArray(next[key]) || !next[key].length) {
          next[key] = [ownerMemberId];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [tasks, ownerMemberId]);

  useEffect(() => {
    if (taskWorkflowMenuTaskId === null && taskRowMoreMenuTaskId === null) return undefined;
    function onPointerDown(event) {
      const t = event.target;
      if (t?.closest?.(".task-workflow-popover") || t?.closest?.(".task-row-more-menu")) return;
      setTaskWorkflowMenuTaskId(null);
      setTaskRowMoreMenuTaskId(null);
    }
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [taskWorkflowMenuTaskId, taskRowMoreMenuTaskId]);

  useEffect(() => {
    function onPointerDown(event) {
      if (!projectMenuRef.current) return;
      if (!projectMenuRef.current.contains(event.target)) {
        setProjectMenuId(null);
      }
    }
    if (projectMenuId !== null) {
      window.addEventListener("mousedown", onPointerDown);
      return () => window.removeEventListener("mousedown", onPointerDown);
    }
    return undefined;
  }, [projectMenuId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    if (currentSection !== "tasks") return;
    if (taskView === "inbox") return;
    if (quickDateAutoDisabled) return;
    if (quickDueDate !== null) return;
    const base = startOfDay(new Date());
    setQuickDueDate(base);
    setQuickDateSelection({
      type: "date",
      date: base,
      rangeStart: base,
      rangeEnd: base,
      startTime: "09:00",
      endTime: "10:00",
    });
  }, [currentSection, taskView, quickDateAutoDisabled, quickDueDate]);

  function notify(message) {
    setToast({ message });
  }

  function openDatePicker(target) {
    if (target !== "row") {
      setRowPickerTaskId(null);
    }
    const baseDate = target === "modal"
      ? (modalDueDate || (selectedDate ? startOfDay(selectedDate) : todayDate))
      : (quickDueDate || (selectedDate ? startOfDay(selectedDate) : todayDate));

    const normalized = startOfDay(baseDate);
    setDatePickerTarget(target);
    setDatePickerTab("date");
    setDatePickerMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
    setDatePickerDate(normalized);
    setDatePickerRangeStart(normalized);
    setDatePickerRangeEnd(normalized);
    setDatePickerIntervalEnabled(false);
    setDatePickerStartTime("09:00");
    setDatePickerEndTime("10:00");
    setShowDatePicker(true);
  }

  async function fetchTaskFileBlob(taskId, fileId, download) {
    const q = download ? "?download=1" : "";
    const response = await fetch(`/tasks/${taskId}/files/${fileId}${q}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(formatApiError(errData.detail) || "Не удалось загрузить файл");
    }
    const contentType = response.headers.get("Content-Type") || "";
    const blob = await response.blob();
    return { blob, contentType };
  }

  function guessPreviewableByName(fileName) {
    return /\.(png|jpe?g|gif|webp|svg|bmp|pdf|txt|csv|json|md|html?)$/i.test(String(fileName || ""));
  }

  async function openTaskAttachment(taskId, fileId, fileName) {
    try {
      const { blob, contentType } = await fetchTaskFileBlob(taskId, fileId, false);
      const url = URL.createObjectURL(blob);
      const openInTab =
        contentType.includes("image/")
        || contentType.includes("pdf")
        || contentType.includes("text/")
        || guessPreviewableByName(fileName);
      if (openInTab) {
        window.open(url, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(url), 180_000);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", fileName || `file-${fileId}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      notify(err.message);
    }
  }

  async function downloadTaskAttachment(taskId, fileId, fileName) {
    try {
      const { blob } = await fetchTaskFileBlob(taskId, fileId, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName || `file-${fileId}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(err.message);
    }
  }

  function openDatePickerFromEvent(target, event) {
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 360;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setDatePickerAnchor({ left, top });
    } else {
      setDatePickerAnchor({ left: 12, top: 80 });
    }
    openDatePicker(target);
  }

  function openDatePickerForTaskRow(task, event) {
    setRowPickerTaskId(task.id);
    setDatePickerTarget("row");
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 360;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setDatePickerAnchor({ left, top });
    } else {
      setDatePickerAnchor({ left: 12, top: 80 });
    }
    const base = task.due_date ? new Date(task.due_date) : (selectedDate ? startOfDay(selectedDate) : todayDate);
    const normalized = startOfDay(base);
    setDatePickerTab("date");
    setDatePickerMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
    setDatePickerDate(normalized);
    setDatePickerRangeStart(normalized);
    setDatePickerRangeEnd(normalized);
    setDatePickerIntervalEnabled(false);
    setDatePickerStartTime("09:00");
    setDatePickerEndTime("10:00");
    setShowDatePicker(true);
  }

  function openEmployeePickerFromEvent(target, event) {
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 320;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setEmployeePickerAnchor({ left, top });
    } else {
      setEmployeePickerAnchor({ left: 12, top: 80 });
    }
    setEmployeePickerTarget(target);
    if (target !== "row") {
      setRowPickerTaskId(null);
    }
    setEmployeePickerDraftIds(
      target === "modal" ? [...modalAssigneeEmployeeIds] : [...quickAssigneeEmployeeIds],
    );
    setShowEmployeePicker(true);
  }

  function openEmployeePickerForTaskRow(task, event) {
    setEmployeePickerTarget("row");
    setRowPickerTaskId(task.id);
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 320;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setEmployeePickerAnchor({ left, top });
    } else {
      setEmployeePickerAnchor({ left: 12, top: 80 });
    }
    const ids = Array.isArray(task.assignee_employee_ids) && task.assignee_employee_ids.length
      ? task.assignee_employee_ids.map(String)
      : (task.assignee_employee_id ? [String(task.assignee_employee_id)] : []);
    setEmployeePickerDraftIds(ids);
    setShowEmployeePicker(true);
  }

  function openProjectPickerFromEvent(target, event) {
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 320;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setProjectPickerAnchor({ left, top });
    } else {
      setProjectPickerAnchor({ left: 12, top: 80 });
    }
    setProjectPickerTarget(target);
    setProjectPickerDraftId(target === "modal" ? modalProjectId : quickProjectId);
    setShowProjectPicker(true);
  }

  function openLabelPickerFromEvent(target, event) {
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    if (rect) {
      const pickerWidth = 320;
      const gap = 10;
      const left = Math.max(12, rect.left - pickerWidth - gap);
      const top = Math.max(12, rect.top);
      setLabelPickerAnchor({ left, top });
    } else {
      setLabelPickerAnchor({ left: 12, top: 80 });
    }
    setLabelPickerTarget(target);
    const initialNames = target === "modal" ? normalizeTagsInput(modalTagsDraft) : quickTagNames;
    setLabelPickerDraftNames(initialNames);
    setShowLabelPicker(true);
  }

  function toggleEmployeeFromPicker(employeeId) {
    const normalizedId = String(employeeId);
    setEmployeePickerDraftIds((prev) => {
      const exists = prev.includes(normalizedId);
      if (exists) return prev.filter((id) => id !== normalizedId);
      return [...prev, normalizedId];
    });
  }

  function clearEmployeePickerSelection() {
    setEmployeePickerDraftIds([]);
  }

  async function applyEmployeePickerSelection() {
    if (employeePickerTarget === "row" && rowPickerTaskId) {
      const ids = employeePickerDraftIds.map(Number).filter(Number.isFinite);
      try {
        await authRequest(`/tasks/${rowPickerTaskId}`, token, {
          method: "PATCH",
          body: JSON.stringify({
            assignee_employee_ids: ids,
            assignee_employee_id: ids[0] ?? null,
          }),
        });
        setToast({ message: "Исполнители обновлены" });
        await loadTasks();
      } catch (err) {
        setError(err.message);
      }
      setRowPickerTaskId(null);
    } else if (employeePickerTarget === "modal") {
      setModalAssigneeEmployeeIds(employeePickerDraftIds);
    } else {
      setQuickAssigneeEmployeeIds(employeePickerDraftIds);
    }
    setShowEmployeePicker(false);
    setEmployeePickerAnchor(null);
  }

  function applyProjectPickerSelection() {
    if (projectPickerTarget === "modal") {
      setModalProjectId(projectPickerDraftId || null);
    } else {
      setQuickProjectId(projectPickerDraftId || null);
    }
    setShowProjectPicker(false);
    setProjectPickerAnchor(null);
  }

  function toggleLabelFromPicker(name) {
    const normalized = String(name || "").trim();
    if (!normalized) return;
    setLabelPickerDraftNames((prev) => (
      prev.includes(normalized) ? prev.filter((item) => item !== normalized) : [...prev, normalized]
    ));
  }

  function applyLabelPickerSelection() {
    if (labelPickerTarget === "modal") {
      setModalTagsDraft(labelPickerDraftNames.join(", "));
    } else {
      setQuickTagNames(labelPickerDraftNames);
    }
    setShowLabelPicker(false);
    setLabelPickerAnchor(null);
  }

  async function applyDatePickerSelection() {
    const base = datePickerTab === "period" ? datePickerRangeStart : datePickerDate;
    const minutes = datePickerIntervalEnabled ? (parseTimeToMinutes(datePickerStartTime) ?? 0) : 0;
    const chosen = new Date(base);
    chosen.setMinutes(chosen.getMinutes() + minutes);

    const selection = {
      type: datePickerTab === "period" ? "period" : (datePickerIntervalEnabled ? "interval" : "date"),
      date: startOfDay(datePickerDate),
      rangeStart: startOfDay(datePickerRangeStart),
      rangeEnd: startOfDay(datePickerRangeEnd),
      startTime: normalizeTimeString(datePickerStartTime, "09:00"),
      endTime: normalizeTimeString(datePickerEndTime, "10:00"),
    };

    if (datePickerTarget === "row" && rowPickerTaskId) {
      try {
        await authRequest(`/tasks/${rowPickerTaskId}`, token, {
          method: "PATCH",
          body: JSON.stringify({ due_date: normalizeDueDate(chosen), section: "tasks" }),
        });
        setToast({ message: "Срок обновлён" });
        await loadTasks();
      } catch (err) {
        setError(err.message);
      }
      setRowPickerTaskId(null);
    } else if (datePickerTarget === "modal") {
      setModalDueDate(chosen);
      setModalDateSelection(selection);
    } else {
      setQuickDueDate(chosen);
      setQuickDateSelection(selection);
      setQuickDateAutoDisabled(false);
    }
    setDatePickerAnchor(null);
    setShowDatePicker(false);
  }

  function resetDatePickerSelection() {
    if (datePickerTarget === "row") {
      setRowPickerTaskId(null);
    } else if (datePickerTarget === "modal") {
      setModalDueDate(null);
      setModalDateSelection(null);
    } else {
      setQuickDueDate(null);
      setQuickDateSelection(null);
      setQuickDateAutoDisabled(true);
    }
    setDatePickerAnchor(null);
    setShowDatePicker(false);
  }

  useEffect(() => {
    if (!isQuickColorOpen && !isModalColorOpen) return undefined;

    function onPointerDown(event) {
      const target = event.target;
      if (target?.closest && target.closest(".color-popover-wrap")) return;
      setIsQuickColorOpen(false);
      setIsModalColorOpen(false);
    }

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [isQuickColorOpen, isModalColorOpen]);

  useEffect(() => {
    if (!showDatePicker && !isQuickFilesPopoverOpen) return undefined;

    function onPointerDown(event) {
      const target = event.target;
      if (target?.closest && (target.closest(".date-picker") || target.closest(".quick-files-popover-wrap"))) return;
      setShowDatePicker(false);
      setDatePickerAnchor(null);
      setIsQuickFilesPopoverOpen(false);
    }

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [showDatePicker]);

  useEffect(() => {
    if (quickFiles.length === 0) {
      setIsQuickFilesPopoverOpen(false);
    }
  }, [quickFiles]);

  useEffect(() => {
    if (!showEmployeePicker) return undefined;

    function onPointerDown(event) {
      const target = event.target;
      if (target?.closest && target.closest(".employee-picker")) return;
      setShowEmployeePicker(false);
      setEmployeePickerAnchor(null);
    }

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [showEmployeePicker]);

  useEffect(() => {
    if (!showProjectPicker) return undefined;

    function onPointerDown(event) {
      const target = event.target;
      if (target?.closest && target.closest(".project-picker")) return;
      setShowProjectPicker(false);
      setProjectPickerAnchor(null);
    }

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [showProjectPicker]);

  useEffect(() => {
    if (!showLabelPicker) return undefined;

    function onPointerDown(event) {
      const target = event.target;
      if (target?.closest && target.closest(".label-picker")) return;
      setShowLabelPicker(false);
      setLabelPickerAnchor(null);
    }

    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [showLabelPicker]);

  function normalizeTagsInput(value) {
    return String(value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 10);
  }

  function handleCalendarSelect(date) {
    const normalized = startOfDay(date);
    setSelectedDate(normalized);
    setCurrentSection("tasks");
    if (isSameDay(normalized, todayDate)) {
      setTaskView("today");
    } else {
      setTaskView("date");
    }
    if (normalized.getFullYear() !== calendarMonth.getFullYear() || normalized.getMonth() !== calendarMonth.getMonth()) {
      setCalendarMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
    }
  }

  function updateFormField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function onModalFileChange(event) {
    if (editingTaskId) {
      setError("Добавление новых файлов доступно при создании задачи");
      event.target.value = "";
      return;
    }
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;
    const next = [...modalFiles, ...selected];
    if (next.length > 5) {
      setError("Можно прикрепить не более 5 файлов");
      return;
    }
    const tooBig = next.find((file) => file.size > 10 * 1024 * 1024);
    if (tooBig) {
      setError(`Файл ${tooBig.name} превышает 10 МБ`);
      return;
    }
    setModalFiles(next);
    setError("");
    event.target.value = "";
  }

  function removeModalFile(indexToRemove) {
    setModalFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  }

  function getTaskAssignees(taskId) {
    const key = String(taskId);
    const ids = Array.isArray(taskAccessMap[key]) && taskAccessMap[key].length
      ? taskAccessMap[key]
      : [ownerMemberId];
    return ids
      .map((id) => teamMembers.find((member) => member.id === id))
      .filter(Boolean);
  }

  /** Исполнители с бэкенда, кроме владельца (у него задача и так видна). */
  function getDelegatedAssigneesForTask(task) {
    const rawIds = [];
    if (Array.isArray(task.assignee_employee_ids) && task.assignee_employee_ids.length) {
      task.assignee_employee_ids.forEach((x) => rawIds.push(String(x)));
    } else if (task.assignee_employee_id != null && task.assignee_employee_id !== "") {
      rawIds.push(String(task.assignee_employee_id));
    }
    const seen = new Set();
    const out = [];
    rawIds.forEach((pk) => {
      if (seen.has(pk)) return;
      seen.add(pk);
      const member = teamMembers.find((m) => String(m.employee_pk) === pk);
      if (!member || member.id === ownerMemberId) return;
      out.push(member);
    });
    return out;
  }

  function toggleTaskAccess(taskId, memberId) {
    const key = String(taskId);
    setTaskAccessMap((prev) => {
      const current = Array.isArray(prev[key]) && prev[key].length ? prev[key] : [ownerMemberId];
      const has = current.includes(memberId);
      if (has && current.length === 1) return prev;
      const nextIds = has ? current.filter((id) => id !== memberId) : [...current, memberId];
      return { ...prev, [key]: nextIds };
    });
  }

  function setMemberOnline(memberId, isOnline) {
    setTeamMembers((prev) => prev.map((member) => {
      if (member.id !== memberId) return member;
      return {
        ...member,
        is_online: isOnline,
        last_seen_at: isOnline ? member.last_seen_at : new Date().toISOString(),
      };
    }));
  }

  function openAddEmployeeModal() {
    setEmployeeForm({ fullName: "", email: "" });
    setEmployeeFormError("");
    setShowAddEmployeeModal(true);
  }

  function openAddDepartmentModal() {
    setDepartmentForm({ name: "" });
    setDepartmentFormError("");
    setShowAddDepartmentModal(true);
  }

  function openMemberModal(member) {
    setSelectedMember(member);
    setIsMemberModalOpen(true);
    setIsEditingMemberName(false);
    setMemberNameDraft(String(member?.full_name || ""));
  }

  async function saveMemberName() {
    if (!selectedMember) return;
    const nextName = memberNameDraft.trim();
    if (nextName.length < 2) return;
    if (!canEditMembers && selectedMember.role !== "owner") return;

    try {
      if (selectedMember.role === "owner") {
        await authRequest("/auth/me", token, {
          method: "PATCH",
          body: JSON.stringify({ full_name: nextName }),
        });
      } else {
        await authRequest(`/employees/${selectedMember.employee_pk}`, token, {
          method: "PATCH",
          body: JSON.stringify({ full_name: nextName }),
        });
      }
      setTeamMembers((prev) => prev.map((item) => (
        item.id === selectedMember.id ? { ...item, full_name: nextName } : item
      )));
      setSelectedMember((prev) => (prev ? { ...prev, full_name: nextName } : prev));
      setIsEditingMemberName(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateSelectedMemberDepartment(nextDepartmentId) {
    if (!selectedMember) return;
    if (!canEditMembers) return;
    const deptId = Number(nextDepartmentId);
    if (!Number.isFinite(deptId)) return;
    try {
      await authRequest(`/employees/${selectedMember.employee_pk}/membership`, token, {
        method: "PATCH",
        body: JSON.stringify({ department_id: deptId }),
      });
      const dept = departments.find((d) => Number(d.id) === deptId);
      const deptName = dept ? dept.name : selectedMember.department_name;
      setTeamMembers((prev) => prev.map((item) => (
        item.id === selectedMember.id ? { ...item, department_id: deptId, department_name: deptName } : item
      )));
      setSelectedMember((prev) => (prev ? { ...prev, department_id: deptId, department_name: deptName } : prev));
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateSelectedMemberRole(nextRole) {
    if (!selectedMember) return;
    if (!canEditMembers) return;
    if (selectedMember.role === "owner") return;
    const role = String(nextRole || "").toLowerCase();
    if (!["member", "admin"].includes(role)) return;
    try {
      await authRequest(`/employees/${selectedMember.employee_pk}/membership`, token, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setTeamMembers((prev) => prev.map((item) => (
        item.id === selectedMember.id ? { ...item, role } : item
      )));
      setSelectedMember((prev) => (prev ? { ...prev, role } : prev));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteSelectedMember() {
    if (!selectedMember) return;
    if (!canEditMembers) return;
    if (selectedMember.role === "owner") return;
    try {
      await authRequest(`/employees/${selectedMember.employee_pk}`, token, { method: "DELETE" });
      setTeamMembers((prev) => prev.filter((item) => item.id !== selectedMember.id));
      setIsMemberModalOpen(false);
      setSelectedMember(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function addEmployee(event) {
    event.preventDefault();
    const fullName = employeeForm.fullName.trim();
    const email = employeeForm.email.trim().toLowerCase();

    if (fullName.length < 2) {
      setEmployeeFormError("Введите имя сотрудника (минимум 2 символа)");
      return;
    }
    if (fullName.length > 50) {
      setEmployeeFormError("Имя сотрудника не должно быть длиннее 50 символов");
      return;
    }
    if (!isValidEmail(email)) {
      setEmployeeFormError("Укажите корректный email");
      return;
    }
    const memberId = createMemberId(email);
    const exists = teamMembers.some((member) => member.id === memberId);
    if (exists) {
      setEmployeeFormError("Сотрудник с таким email уже добавлен");
      return;
    }

    try {
      const created = await authRequest("/employees", token, {
        method: "POST",
        body: JSON.stringify({ full_name: fullName, email }),
      });
      if (created?.invitation_sent) {
        setTeamNotice("Приглашение для регистрации отправлено на указанную почту.");
        window.setTimeout(() => setTeamNotice(""), 4500);
      }
      setTeamMembers((prev) => {
        const owner = prev.find((member) => member.role === "owner");
        const others = prev.filter((member) => member.role !== "owner");
        const nextMember = {
          id: memberId,
          employee_pk: created.id,
          full_name: created.full_name || fullName,
          email: created.email || email,
          role: created.role || "member",
          is_online: false,
          last_seen_at: null,
          department_id: created.department_id ?? null,
          department_name: created.department_name ?? "",
          created_at: new Date().toISOString(),
        };
        return owner ? [owner, ...others, nextMember] : [...prev, nextMember];
      });
      setShowAddEmployeeModal(false);
    } catch (err) {
      setEmployeeFormError(err.message);
    }
  }

  async function addDepartment(event) {
    event.preventDefault();
    const name = departmentForm.name.trim();
    if (!name) {
      setDepartmentFormError("Введите название отдела");
      return;
    }
    if (name.length > 120) {
      setDepartmentFormError("Название отдела не должно быть длиннее 120 символов");
      return;
    }

    try {
      const created = await authRequest("/departments", token, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setDepartments((prev) => [...prev, created]);
      setSelectedDepartmentId(String(created.id));
      setShowAddDepartmentModal(false);
    } catch (err) {
      setDepartmentFormError(err.message);
    }
  }

  async function createTask(event) {
    event.preventDefault();
    setError("");

    const title = form.title.trim();
    if (!title) {
      setError("Название задачи обязательно");
      return;
    }

    try {
      await authRequest("/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          title,
          description: form.description.trim() || null,
          status: form.status,
          priority: form.priority,
          due_date: normalizeDueDate(form.due_date),
        }),
      });
      setForm(initialTaskForm);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createQuickTask(event) {
    event.preventDefault();
    setError("");
    const title = quickTitle.trim();
    const assigneeIds = quickAssigneeEmployeeIds
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id));
    const tags = quickTagNames.slice(0, 10);
    const assigneeId = assigneeIds[0] ?? null;
    const projectId = quickProjectId ? Number(quickProjectId) : null;
    const dueDate = quickDueDate || (taskView === "date" && selectedDate ? selectedDate : (taskView === "today" ? todayDate : null));

    if (!title) return;
    try {
      if (quickFiles.length > 0) {
        const formData = new FormData();
        formData.append("title", title);
        formData.append("description", "");
        formData.append("status", "todo");
        formData.append("priority", "medium");
        formData.append("due_date", dueDate ? normalizeDueDate(dueDate) : "");
        formData.append("section", (dueDate || taskView !== "inbox") ? "tasks" : "inbox");
        formData.append("color", quickColor.trim() || "");
        formData.append("assignee_employee_id", assigneeId ? String(assigneeId) : "");
        formData.append("assignee_employee_ids", assigneeIds.join(","));
        formData.append("project_id", projectId ? String(projectId) : "");
        formData.append("tags", tags.join(","));
        quickFiles.forEach((file) => formData.append("files", file));

        await authRequestForm("/tasks/with-files", token, formData, { method: "POST" });
        setToast({ message: "Задача с файлами добавлена" });
      } else if (taskView === "inbox") {
        if (quickDueDate) {
          await authRequest("/tasks", token, {
            method: "POST",
            body: JSON.stringify({
              title,
              description: null,
              status: "todo",
              priority: "medium",
              due_date: normalizeDueDate(quickDueDate),
              color: quickColor.trim() || null,
              assignee_employee_id: assigneeId,
              assignee_employee_ids: assigneeIds,
              project_id: projectId,
              tags,
            }),
          });
        } else {
          const formData = new FormData();
          formData.append("title", title);
          formData.append("description", "");
          formData.append("color", quickColor.trim() || "");
          formData.append("assignee_employee_id", assigneeId ? String(assigneeId) : "");
          formData.append("assignee_employee_ids", assigneeIds.join(","));
          formData.append("project_id", projectId ? String(projectId) : "");
          formData.append("tags", tags.join(","));
          await authRequestForm("/tasks/inbox", token, formData, { method: "POST" });
        }
      } else {
        await authRequest("/tasks", token, {
          method: "POST",
          body: JSON.stringify({
            title,
            description: null,
            status: "todo",
            priority: "medium",
            due_date: dueDate ? normalizeDueDate(dueDate) : null,
            color: quickColor.trim() || null,
            assignee_employee_id: assigneeId,
            assignee_employee_ids: assigneeIds,
            project_id: projectId,
            tags,
          }),
        });
      }
      setQuickTitle("");
      setQuickColor("");
      setIsQuickColorOpen(false);
      setQuickDueDate(null);
      setQuickAssigneeEmployeeIds([]);
      setQuickProjectId(null);
      setQuickTagNames([]);
      setQuickFiles([]);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTaskFromModal() {
    const title = modalTitle.trim();
    if (!title) return;
    setError("");
    try {
      const tags = normalizeTagsInput(modalTagsDraft);
      const assigneeIds = modalAssigneeEmployeeIds
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id));
      const assigneeId = assigneeIds[0] ?? null;
      const projectId = modalProjectId ? Number(modalProjectId) : null;
      const color = modalColor.trim() || null;
      const description = modalDescription.trim() || null;
      const payload = {
        title,
        description,
        color,
        due_date: modalDueDate ? normalizeDueDate(modalDueDate) : null,
        assignee_employee_id: assigneeId,
        assignee_employee_ids: assigneeIds,
        project_id: projectId,
        tags,
        parent_task_id: createSubtaskParentId || null,
      };
      if (editingTaskId) {
        const editPayload = { ...payload };
        delete editPayload.parent_task_id;
        await authRequest(`/tasks/${editingTaskId}`, token, {
          method: "PATCH",
          body: JSON.stringify(editPayload),
        });
        setToast({ message: "Задача обновлена" });
      } else if (modalFiles.length) {
        const formData = new FormData();
        formData.append("title", title);
        formData.append("description", description || "");
        formData.append("status", "todo");
        formData.append("priority", "medium");
        formData.append("due_date", payload.due_date || "");
        formData.append("section", payload.due_date ? "tasks" : "inbox");
        formData.append("color", color || "");
        formData.append("assignee_employee_id", assigneeId ? String(assigneeId) : "");
        formData.append("assignee_employee_ids", assigneeIds.join(","));
        formData.append("project_id", projectId ? String(projectId) : "");
        formData.append("parent_task_id", createSubtaskParentId ? String(createSubtaskParentId) : "");
        formData.append("tags", tags.join(","));
        modalFiles.forEach((file) => formData.append("files", file));
        await authRequestForm("/tasks/with-files", token, formData, { method: "POST" });
      } else if (modalDueDate) {
        await authRequest("/tasks", token, {
          method: "POST",
          body: JSON.stringify({ ...payload, status: "todo", priority: "medium" }),
        });
      } else {
        const formData = new FormData();
        formData.append("title", title);
        formData.append("description", description || "");
        formData.append("color", color || "");
        formData.append("assignee_employee_id", assigneeId ? String(assigneeId) : "");
        formData.append("assignee_employee_ids", assigneeIds.join(","));
        formData.append("project_id", projectId ? String(projectId) : "");
        formData.append("parent_task_id", createSubtaskParentId ? String(createSubtaskParentId) : "");
        formData.append("tags", tags.join(","));
        modalFiles.forEach((file) => formData.append("files", file));
        await authRequestForm("/tasks/inbox", token, formData, { method: "POST" });
      }
      setModalTitle("");
      setModalDescription("");
      setModalFiles([]);
      setModalExistingAttachments([]);
      setModalColor("");
      setModalTagsDraft("");
      setModalAssigneeEmployeeIds([]);
      setModalProjectId(null);
      setIsModalColorOpen(false);
      setModalDueDate(null);
      setEditingTaskId(null);
      setCreateSubtaskParentId(null);
      setShowCreateModal(false);
      setCurrentSection("tasks");
      if (!editingTaskId) {
        const hasFiles = modalFiles.length > 0;
        if (createSubtaskParentId) {
          setToast({ message: "Подзадача добавлена" });
        } else {
          setToast({ message: hasFiles ? "Задача с файлами добавлена" : (modalDueDate ? "Задача добавлена с датой" : "Задача добавлена во «Входящие»") });
        }
      }
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateTaskStatus(task, status) {
    try {
      await authRequest(`/tasks/${task.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleStatus(task) {
    const next = task.status === "todo" ? "in_progress" : task.status === "in_progress" ? "done" : "todo";
    await updateTaskStatus(task, next);
  }

  async function deleteTask(taskId) {
    try {
      await authRequest(`/tasks/${taskId}`, token, { method: "DELETE" });
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function patchTaskFields(taskId, body) {
    await authRequest(`/tasks/${taskId}`, token, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    await loadTasks();
  }

  async function reorderInboxTasks(orderedIds) {
    await authRequest("/tasks/reorder", token, {
      method: "POST",
      body: JSON.stringify({ task_ids: orderedIds }),
    });
    await loadTasks();
  }

  async function copyTaskToBoard(task) {
    try {
      let list = await authRequest("/boards", token, { method: "GET" });
      if (!Array.isArray(list) || !list.length) {
        await authRequest("/boards", token, {
          method: "POST",
          body: JSON.stringify({ name: "Как работают доски", with_default_columns: true }),
        });
        list = await authRequest("/boards", token, { method: "GET" });
      }
      const firstBoard = list[0];
      const detail = await authRequest(`/boards/${firstBoard.id}`, token, { method: "GET" });
      const colId = detail?.columns?.[0]?.id;
      if (!colId) {
        notify("На доске нет колонок");
        return;
      }
      await authRequest(`/boards/columns/${colId}/cards`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(task.title || "").trim() || "Задача",
          description: String(task.description || "").trim() || null,
        }),
      });
      notify("Скопировано на доску");
    } catch (err) {
      setError(err.message);
    }
  }

  function taskDeepLink(taskId) {
    const path = window.location.pathname || "/app";
    const origin = window.location.origin || "";
    return `${origin}${path}?task=${encodeURIComponent(String(taskId))}`;
  }

  function googleCalendarUrlForTask(task) {
    const title = encodeURIComponent(String(task.title || "Задача"));
    const start = task.due_date ? new Date(task.due_date) : new Date();
    if (Number.isNaN(start.getTime())) return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}`;
    const y = start.getUTCFullYear();
    const m = String(start.getUTCMonth() + 1).padStart(2, "0");
    const d = String(start.getUTCDate()).padStart(2, "0");
    const h = String(start.getUTCHours()).padStart(2, "0");
    const mi = String(start.getUTCMinutes()).padStart(2, "0");
    const dates = `${y}${m}${d}T${h}${mi}00Z/${y}${m}${d}T${h}${mi}00Z`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}`;
  }

  async function duplicateTask(task) {
    try {
      const assigneeIds = Array.isArray(task.assignee_employee_ids) ? task.assignee_employee_ids : [];
      await authRequest("/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          title: `${String(task.title || "").trim() || "Задача"} (копия)`,
          description: task.description ?? null,
          status: "todo",
          priority: task.priority || "medium",
          due_date: task.due_date ? normalizeDueDate(new Date(task.due_date)) : null,
          is_favorite: Boolean(task.is_favorite),
          is_unread: true,
          section: task.section === "inbox" && !task.due_date ? "inbox" : "tasks",
          color: task.color || null,
          assignee_employee_id: task.assignee_employee_id ?? null,
          project_id: task.project_id ?? null,
          parent_task_id: null,
          workflow_status:
            task.status === "done"
              ? "not_started"
              : (task.workflow_status === "in_progress" || task.status === "in_progress"
                ? "in_progress"
                : (task.workflow_status || "not_started")),
          assignee_employee_ids: assigneeIds,
          tags: Array.isArray(task.tags) ? task.tags : [],
        }),
      });
      notify("Копия создана");
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function cutTaskToClipboard(task) {
    try {
      const payload = JSON.stringify({
        title: task.title,
        description: task.description,
        tags: task.tags,
        color: task.color,
      });
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      }
      await deleteTask(task.id);
      notify("Вырезано в буфер");
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleInboxTaskComplete(task) {
    const isDone = task.status === "done";
    try {
      if (isDone) {
        const wf = task.workflow_status || "not_started";
        const nextStatus = wf === "in_progress" ? "in_progress" : "todo";
        await patchTaskFields(task.id, { status: nextStatus });
      } else {
        await patchTaskFields(task.id, { status: "done" });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setTaskWorkflowMenuTaskId(null);
    }
  }

  async function applyTaskWorkflow(task, workflowId) {
    try {
      await patchTaskFields(task.id, { workflow_status: workflowId });
      setTaskWorkflowMenuTaskId(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function patchTaskDueTomorrow(task) {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    t.setHours(23, 59, 0, 0);
    try {
      await patchTaskFields(task.id, { due_date: normalizeDueDate(t), section: "tasks" });
      notify("Срок: завтра");
    } catch (err) {
      setError(err.message);
    }
    setTaskRowMoreMenuTaskId(null);
  }

  function openCreateSubtaskModal(parentTask) {
    setEditingTaskId(null);
    setCreateSubtaskParentId(parentTask.id);
    setModalTitle("");
    setModalDescription("");
    setModalFiles([]);
    setModalExistingAttachments([]);
    setModalColor(String(parentTask.color || ""));
    setModalTagsDraft(Array.isArray(parentTask.tags) ? parentTask.tags.join(", ") : "");
    setModalAssigneeEmployeeIds(
      Array.isArray(parentTask.assignee_employee_ids) ? parentTask.assignee_employee_ids.map(String) : [],
    );
    setModalProjectId(parentTask.project_id ?? null);
    setModalDueDate(parentTask.due_date ? new Date(parentTask.due_date) : null);
    setShowCreateModal(true);
  }

  function openEditTaskModal(task) {
    setCreateSubtaskParentId(null);
    setEditingTaskId(task.id);
    setModalTitle(String(task.title || ""));
    setModalDescription(String(task.description || ""));
    setModalFiles([]);
    setModalExistingAttachments(Array.isArray(task.attachments) ? task.attachments : []);
    setModalColor(String(task.color || ""));
    setModalTagsDraft(Array.isArray(task.tags) ? task.tags.join(", ") : "");
    setModalAssigneeEmployeeIds(Array.isArray(task.assignee_employee_ids) ? task.assignee_employee_ids.map(String) : []);
    setModalProjectId(task.project_id ?? null);
    setModalDueDate(task.due_date ? new Date(task.due_date) : null);
    setShowCreateModal(true);
  }

  function closeTaskModal() {
    setShowCreateModal(false);
    setEditingTaskId(null);
    setCreateSubtaskParentId(null);
  }

  async function onDropStatus(targetStatus) {
    if (dragTaskId === null) return;
    const task = tasks.find((item) => item.id === dragTaskId);
    setDragTaskId(null);
    if (!task || task.status === targetStatus) return;
    await updateTaskStatus(task, targetStatus);
  }

  const timeSlots = Array.from({ length: 48 }, (_, i) => {
    const hour = String(Math.floor(i / 2)).padStart(2, "0");
    const minute = i % 2 === 0 ? "00" : "30";
    return `${hour}:${minute}`;
  });

  useEffect(() => {
    if (!isResizingTimeRail) return;

    const minWidth = 180;
    const maxWidth = 520;

    function onMouseMove(event) {
      const delta = resizeStartXRef.current - event.clientX;
      const next = resizeStartWidthRef.current + delta;
      setTimeRailWidth(Math.max(minWidth, Math.min(maxWidth, next)));
    }

    function onMouseUp() {
      setIsResizingTimeRail(false);
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isResizingTimeRail]);

  useEffect(() => {
    if (!isScheduleSelecting) return;

    function getSlotIndex(event) {
      const el = document.elementFromPoint(event.clientX, event.clientY);
      const row = el?.closest ? el.closest(".time-grid-row") : null;
      const raw = row?.dataset?.index;
      const idx = raw !== undefined ? Number(raw) : NaN;
      if (!Number.isFinite(idx)) return null;
      return Math.max(0, Math.min(47, idx));
    }

    function onMouseMove(event) {
      const idx = getSlotIndex(event);
      if (idx === null) return;
      const start = scheduleStartIndexRef.current;
      if (start === null || start === undefined) return;
      const startIndex = Math.min(start, idx);
      const endIndex = Math.max(start, idx);
      setScheduleSelection({ startIndex, endIndex });
    }

    function onMouseUp(event) {
      const idx = getSlotIndex(event);
      const start = scheduleStartIndexRef.current;
      scheduleStartIndexRef.current = null;
      setIsScheduleSelecting(false);

      const finalIdx = idx === null ? start : idx;
      if (finalIdx === null || finalIdx === undefined) {
        setScheduleSelection(null);
        return;
      }

      const startIndex = Math.min(start, finalIdx);
      const endIndex = Math.max(start, finalIdx);
      setScheduleSelection({ startIndex, endIndex });

      const base = selectedDate ? startOfDay(selectedDate) : todayDate;
      const startMinutes = startIndex * 30;
      const endMinutes = (endIndex + 1) * 30;
      const startAt = new Date(base);
      startAt.setMinutes(startAt.getMinutes() + startMinutes);
      const endAt = new Date(base);
      endAt.setMinutes(endAt.getMinutes() + endMinutes);

      setModalTitle("");
      setModalDescription("");
      setModalFiles([]);
      setModalExistingAttachments([]);
      setModalColor("");
      setModalTagsDraft("");
      setModalAssigneeEmployeeIds([]);
      setModalProjectId(null);
      setIsModalColorOpen(false);
      setModalDueDate(startOfDay(startAt));
      setScheduleSelection(null);
      setShowCreateModal(true);
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScheduleSelecting, selectedDate, todayDate]);

  useEffect(() => {
    function updateNow() {
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      const rail = timeRailRef.current;
      const firstRow = rail?.querySelector(".time-grid-row");
      if (!firstRow) return;

      const halfHourPx = firstRow.getBoundingClientRect().height;
      const minutePx = halfHourPx / 30;
      const rowTop = firstRow.offsetTop;
      setNowLineTop(rowTop + minutes * minutePx);
    }

    updateNow();
    const intervalId = setInterval(updateNow, 1000);
    return () => clearInterval(intervalId);
  }, []);

  const showTimeRail = currentSection !== "calendar" && currentSection !== "team" && currentSection !== "boards" && currentSection !== "labels";
  const boardTitle = currentSection === "team"
    ? "Сотрудники"
    : (currentSection === "labels"
      ? "Метки и цвета"
      : (currentSection === "boards" ? (activeBoard?.name || "Доска") : taskTitle));

  const filteredBoardColumns = useMemo(() => {
    const columns = Array.isArray(activeBoard?.columns) ? activeBoard.columns : [];
    const query = boardsSearch.trim().toLowerCase();
    return columns.map((column) => {
      const cards = Array.isArray(column.cards) ? column.cards : [];
      const filteredCards = cards.filter((card) => {
        if (boardsFilter === "with_description" && !String(card.description || "").trim()) return false;
        if (boardsFilter === "without_description" && String(card.description || "").trim()) return false;
        if (!query) return true;
        const hay = `${card.title || ""} ${card.description || ""}`.toLowerCase();
        return hay.includes(query);
      });
      return { ...column, cards: filteredCards };
    });
  }, [activeBoard, boardsSearch, boardsFilter]);
  const modalHeaderTitle = useMemo(() => {
    if (editingTaskId) return "Изменить задачу";
    if (createSubtaskParentId) return "Новая подзадача";
    const sel = modalDateSelection;
    if (!sel && !modalDueDate) return "Новая задача";

    const type = sel?.type || "date";
    if (type === "interval") {
      const day = formatDayMonthRu(sel?.date || modalDueDate);
      return `Добавить задачу на ${day}, ${sel?.startTime || "09:00"}-${sel?.endTime || "10:00"}`;
    }
    if (type === "period") {
      const start = sel?.rangeStart || sel?.date || modalDueDate;
      const end = sel?.rangeEnd || sel?.date || modalDueDate;
      const startDay = start.getDate();
      const endDay = end.getDate();
      const sameMonth = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
      if (sameMonth) {
        const month = start.toLocaleDateString("ru-RU", { month: "long" });
        return `Добавить задачу на ${startDay}-${endDay} ${month}`;
      }
      return `Добавить задачу на ${formatDayMonthRu(start)} - ${formatDayMonthRu(end)}`;
    }
    return `Добавить задачу на ${formatDayMonthRu(sel?.date || modalDueDate)}`;
  }, [editingTaskId, createSubtaskParentId, modalDateSelection, modalDueDate]);

  useEffect(() => {
    if (currentSection !== "boards") return;
    setBoardNameDraft(activeBoard?.name || "");
  }, [currentSection, activeBoard?.name]);

  function openAddBoardModal() {
    setBoardForm({ name: "" });
    setBoardFormError("");
    setShowAddBoardModal(true);
  }

  function openCreateProjectModal(parentId = null) {
    setProjectEditId(null);
    setProjectForm({ name: "", parentId });
    setProjectFormError("");
    setShowProjectModal(true);
  }

  function openRenameProjectModal(project) {
    setProjectEditId(project.id);
    setProjectForm({ name: project.name || "", parentId: project.parent_id ?? null });
    setProjectFormError("");
    setProjectMenuId(null);
    setShowProjectModal(true);
  }

  async function saveProject(event) {
    event.preventDefault();
    const name = String(projectForm.name || "").trim();
    if (!name) {
      setProjectFormError("Введите название проекта");
      return;
    }
    try {
      if (projectEditId) {
        await authRequest(`/projects/${projectEditId}`, token, {
          method: "PATCH",
          body: JSON.stringify({ name }),
        });
        notify("Проект переименован");
      } else {
        await authRequest("/projects", token, {
          method: "POST",
          body: JSON.stringify({
            name,
            is_favorite: false,
            parent_id: projectForm.parentId,
          }),
        });
        notify("Проект создан");
      }
      setShowProjectModal(false);
      setProjectForm({ name: "", parentId: null });
      setProjectEditId(null);
      await loadProjects();
    } catch (err) {
      setProjectFormError(err.message);
    }
  }

  async function toggleProjectFavorite(project) {
    try {
      await authRequest(`/projects/${project.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ is_favorite: !project.is_favorite }),
      });
      await loadProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setProjectMenuId(null);
    }
  }

  async function deleteProject(project) {
    const ok = window.confirm(`Удалить проект "${project.name}"?`);
    if (!ok) return;
    try {
      await authRequest(`/projects/${project.id}`, token, { method: "DELETE" });
      notify("Проект удален");
      await loadProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setProjectMenuId(null);
    }
  }

  function openCreateLabelPresetModal() {
    setLabelPresetDraft({ id: null, name: "", color: "blue" });
    setTaskMetaError("");
    setShowLabelPresetModal(true);
  }

  function openEditLabelPresetModal(item) {
    setLabelPresetDraft({ id: item.id, name: item.name, color: item.color || "blue" });
    setTaskMetaError("");
    setShowLabelPresetModal(true);
  }

  function openCreateColorPresetModal() {
    setColorPresetDraft({ id: null, name: "", color: "blue" });
    setTaskMetaError("");
    setShowColorPresetModal(true);
  }

  function openEditColorPresetModal(item) {
    setColorPresetDraft({ id: item.id, name: item.name, color: item.color || "blue" });
    setTaskMetaError("");
    setShowColorPresetModal(true);
  }

  async function saveLabelPreset(event) {
    event.preventDefault();
    const name = labelPresetDraft.name.trim();
    if (!name) {
      setTaskMetaError("Введите название метки");
      return;
    }
    try {
      if (labelPresetDraft.id) {
        await authRequest(`/task-meta/labels/${labelPresetDraft.id}`, token, {
          method: "PATCH",
          body: JSON.stringify({ name, color: labelPresetDraft.color }),
        });
      } else {
        await authRequest("/task-meta/labels", token, {
          method: "POST",
          body: JSON.stringify({ name, color: labelPresetDraft.color }),
        });
      }
      setShowLabelPresetModal(false);
      await loadTaskMeta();
    } catch (err) {
      setTaskMetaError(err.message);
    }
  }

  async function saveColorPreset(event) {
    event.preventDefault();
    const name = colorPresetDraft.name.trim();
    if (!name) {
      setTaskMetaError("Введите название цвета");
      return;
    }
    try {
      if (colorPresetDraft.id) {
        await authRequest(`/task-meta/colors/${colorPresetDraft.id}`, token, {
          method: "PATCH",
          body: JSON.stringify({ name, color: colorPresetDraft.color }),
        });
      } else {
        await authRequest("/task-meta/colors", token, {
          method: "POST",
          body: JSON.stringify({ name, color: colorPresetDraft.color }),
        });
      }
      setShowColorPresetModal(false);
      await loadTaskMeta();
    } catch (err) {
      setTaskMetaError(err.message);
    }
  }

  async function deleteLabelPreset(id) {
    try {
      await authRequest(`/task-meta/labels/${id}`, token, { method: "DELETE" });
      await loadTaskMeta();
    } catch (err) {
      setTaskMetaError(err.message);
    }
  }

  async function deleteColorPreset(id) {
    try {
      await authRequest(`/task-meta/colors/${id}`, token, { method: "DELETE" });
      await loadTaskMeta();
    } catch (err) {
      setTaskMetaError(err.message);
    }
  }

  async function addBoard(event) {
    event.preventDefault();
    const name = boardForm.name.trim();
    if (!name) {
      setBoardFormError("Введите название доски");
      return;
    }

    try {
      const created = await authRequest("/boards", token, {
        method: "POST",
        body: JSON.stringify({ name, with_default_columns: true }),
      });
      setShowAddBoardModal(false);
      setIsEditingBoardName(false);
      await loadBoards();
      if (created?.id) {
        setActiveBoardId(created.id);
      }
    } catch (err) {
      setBoardFormError(err.message);
    }
  }

  async function saveBoardName() {
    const next = boardNameDraft.trim();
    if (!next) return;
    if (!activeBoardId) return;
    try {
      await authRequest(`/boards/${activeBoardId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ name: next }),
      });
      setIsEditingBoardName(false);
      await loadBoards();
      await loadActiveBoard(activeBoardId);
    } catch (err) {
      setBoardsError(err.message);
      setIsEditingBoardName(false);
    }
  }

  function openAddColumn() {
    setColumnForm({ title: "" });
    setColumnFormError("");
    setShowAddColumnModal(true);
  }

  async function addColumn(event) {
    event.preventDefault();
    if (!activeBoardId) return;
    const title = columnForm.title.trim();
    if (!title) {
      setColumnFormError("Введите название колонки");
      return;
    }
    try {
      await authRequest(`/boards/${activeBoardId}/columns`, token, {
        method: "POST",
        body: JSON.stringify({ title }),
      });
      setShowAddColumnModal(false);
      await loadActiveBoard(activeBoardId);
    } catch (err) {
      setColumnFormError(err.message);
    }
  }

  function openCreateCard(columnId) {
    setCardFormError("");
    setCardDraft({ id: null, column_id: columnId, title: "", description: "" });
    setShowCardModal(true);
  }

  function openEditCard(card) {
    setCardFormError("");
    setCardDraft({
      id: card.id,
      column_id: card.column_id,
      title: card.title || "",
      description: card.description || "",
    });
    setShowCardModal(true);
  }

  async function saveCard(event) {
    event.preventDefault();
    const title = String(cardDraft.title || "").trim();
    if (!title) {
      setCardFormError("Введите название карточки");
      return;
    }
    if (!cardDraft.column_id) {
      setCardFormError("Не выбрана колонка");
      return;
    }
    try {
      if (cardDraft.id) {
        await authRequest(`/boards/cards/${cardDraft.id}`, token, {
          method: "PATCH",
          body: JSON.stringify({
            title,
            description: String(cardDraft.description || "").trim() || null,
            column_id: Number(cardDraft.column_id),
          }),
        });
      } else {
        await authRequest(`/boards/columns/${cardDraft.column_id}/cards`, token, {
          method: "POST",
          body: JSON.stringify({
            title,
            description: String(cardDraft.description || "").trim() || null,
          }),
        });
      }
      setShowCardModal(false);
      await loadActiveBoard(activeBoardId);
    } catch (err) {
      setCardFormError(err.message);
    }
  }

  async function deleteCard(cardId) {
    if (!cardId) return;
    try {
      await authRequest(`/boards/cards/${cardId}`, token, { method: "DELETE" });
      await loadActiveBoard(activeBoardId);
    } catch (err) {
      setBoardsError(err.message);
    }
  }

  async function deleteActiveBoard() {
    if (!activeBoardId) return;
    try {
      await authRequest(`/boards/${activeBoardId}`, token, { method: "DELETE" });
      setIsBoardsSettingsOpen(false);
      await loadBoards();
      setActiveBoard(null);
    } catch (err) {
      setBoardsError(err.message);
    }
  }

  async function moveBoardCard(cardId, targetColumnId) {
    if (!cardId || !targetColumnId) return;
    try {
      await authRequest(`/boards/cards/${cardId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ column_id: Number(targetColumnId) }),
      });
      await loadActiveBoard(activeBoardId);
    } catch (err) {
      setBoardsError(err.message);
    }
  }

  return (
    <main
      className={`workspace ${showTimeRail && isTimeRailOpen ? "" : "workspace-time-collapsed"}`}
      style={{ gridTemplateColumns: `56px ${isNavOpen ? 320 : 0}px minmax(360px, 1fr) ${showTimeRail ? (isTimeRailOpen ? timeRailWidth : 0) : 0}px` }}
    >
      <aside className="left-rail">
        <button
          className="rail-btn"
          aria-label="Добавить"
          onClick={() => {
            setModalDueDate(null);
            setModalColor("");
            setModalTagsDraft("");
            setModalAssigneeEmployeeIds([]);
            setModalProjectId(null);
            setIsModalColorOpen(false);
            setModalDueDate(null);
            setModalDateSelection(null);
            setModalTitle("");
            setModalDescription("");
            setModalFiles([]);
            setModalExistingAttachments([]);
            setEditingTaskId(null);
            setShowCreateModal(true);
          }}
        >
          <svg className="rail-plus-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" className="rail-plus-bg" />
            <path d="M12 8v8M8 12h8" className="rail-plus-mark" fill="none" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button
          className={`rail-btn ${currentSection === "tasks" ? "rail-btn-active" : ""}`}
          aria-label="Задачи"
          onClick={() => setCurrentSection("tasks")}
        >
          <svg className="rail-check-icon" viewBox="0 0 64 64" role="img" aria-hidden="true">
            <path
              d="M18 33l9 9 19-19"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          className={`rail-btn ${currentSection === "calendar" ? "rail-btn-active" : ""}`}
          aria-label="Календарь"
          onClick={() => setCurrentSection("calendar")}
        >
          <svg className="rail-calendar-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button
          className={`rail-btn ${currentSection === "boards" ? "rail-btn-active" : ""}`}
          aria-label="Доски"
          onClick={() => setCurrentSection("boards")}
        >
          <svg className="rail-columns-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" />
            <rect x="7.5" y="7.5" width="3" height="9" rx="0.8" fill="#f3ecdf" />
            <rect x="13.5" y="7.5" width="3" height="6.2" rx="0.8" fill="#f3ecdf" />
          </svg>
        </button>
        <button
          className={`rail-btn ${currentSection === "team" ? "rail-btn-active" : ""}`}
          aria-label="Сотрудники"
          onClick={() => setCurrentSection("team")}
        >
          <svg className="rail-user-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path
              d="M5 19c.7-3 3.1-4.8 7-4.8s6.3 1.8 7 4.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button className="rail-btn rail-avatar" aria-label="Поиск" onClick={() => setIsSearchOpen(true)}>
          <svg className="rail-search-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <circle cx="11" cy="11" r="5.7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </aside>

      <aside className={`side-nav ${isNavOpen ? "side-nav-open" : ""}`}>
        {currentSection === "calendar" ? (
          <div className="calendar-side-modes">
            <button type="button" className="calendar-mode-btn">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              </span>
              <span>День</span>
            </button>
            <button type="button" className="calendar-mode-btn">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="3.5" y="6" width="4.5" height="12" rx="1.2" fill="currentColor" />
                  <rect x="9.75" y="6" width="4.5" height="12" rx="1.2" fill="currentColor" />
                  <rect x="16" y="6" width="4.5" height="12" rx="1.2" fill="currentColor" />
                </svg>
              </span>
              <span>5 дней</span>
            </button>
            <button type="button" className="calendar-mode-btn">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="2.5" y="6" width="3.7" height="12" rx="1" fill="currentColor" />
                  <rect x="7.6" y="6" width="3.7" height="12" rx="1" fill="currentColor" />
                  <rect x="12.7" y="6" width="3.7" height="12" rx="1" fill="currentColor" />
                  <rect x="17.8" y="6" width="3.7" height="12" rx="1" fill="currentColor" />
                </svg>
              </span>
              <span>Неделя</span>
            </button>
            <button type="button" className="calendar-mode-btn calendar-mode-btn-active">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="3.5" y="4.5" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="10" y="4.5" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="16.5" y="4.5" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="3.5" y="10" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="10" y="10" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="16.5" y="10" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="3.5" y="15.5" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="10" y="15.5" width="4" height="4" rx="1" fill="currentColor" />
                  <rect x="16.5" y="15.5" width="4" height="4" rx="1" fill="currentColor" />
                </svg>
              </span>
              <span>Месяц</span>
            </button>
            <button type="button" className="calendar-mode-btn">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="4" y="5.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M4 10h16M9.3 10v9M14.7 10v9" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 4v3M16 4v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </span>
              <span>Год</span>
            </button>
            <button type="button" className="calendar-mode-btn">
              <span className="calendar-mode-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="img">
                  <rect x="3.5" y="5.5" width="17" height="13" rx="2.4" fill="none" stroke="currentColor" strokeWidth="2" />
                  <text x="12" y="14.2" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="currentColor">10</text>
                </svg>
              </span>
              <span>10 лет</span>
            </button>
          </div>
        ) : currentSection === "team" ? (
          <div className="departments-nav">
            <div className="departments-nav-head">
              <h3>Отделы</h3>
              <button
                type="button"
                className="departments-add-btn"
                aria-label="Добавить отдел"
                onClick={openAddDepartmentModal}
              >
                <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="departments-nav-list">
              <button
                type="button"
                className={`departments-nav-item ${selectedDepartmentId === "all" ? "departments-nav-item-active" : ""}`}
                onClick={() => setSelectedDepartmentId("all")}
              >
                Все сотрудники
              </button>
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  className={`departments-nav-item ${String(dept.id) === String(selectedDepartmentId) ? "departments-nav-item-active" : ""}`}
                  onClick={() => setSelectedDepartmentId(String(dept.id))}
                >
                  {dept.name}
                </button>
              ))}
            </div>
          </div>
        ) : currentSection === "boards" ? (
          <div className="boards-nav">
            <div className="boards-nav-head">
              <button
                type="button"
                className="boards-add-btn"
                aria-label="Добавить доску"
                onClick={openAddBoardModal}
              >
                <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="boards-nav-list">
              {boards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  className={`boards-nav-item ${board.id === activeBoardId ? "boards-nav-item-active" : ""}`}
                  onClick={() => setActiveBoardId(board.id)}
                >
                  <span className="boards-nav-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" role="img" focusable="false" aria-hidden="true">
                      <rect x="5" y="6" width="6" height="12" rx="1.6" />
                      <rect x="13" y="6" width="6" height="12" rx="1.6" />
                    </svg>
                  </span>
                  {board.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
        <>
          <div className="side-nav-head">
            <button
              className="side-nav-arrow"
              type="button"
              aria-label="Назад"
              onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
            >
              ‹
            </button>
            <h3>{miniMonthTitle}</h3>
            <button
              className="side-nav-arrow"
              type="button"
              aria-label="Вперед"
              onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
            >
              ›
            </button>
          </div>

          <div className="side-nav-calendar">
            <span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span>
          </div>
          <div className="side-nav-days">
            {miniCalendarCells.map((cell) => {
              const weekday = cell.date.getDay();
              const isWeekend = weekday === 0 || weekday === 6;
              const isToday = isSameDay(cell.date, todayDate);
              const isSelected = selectedDate && isSameDay(cell.date, selectedDate);
              const dayKey = dateKey(cell.date);

              return (
                <button
                  key={dayKey}
                  type="button"
                  className={`side-day ${cell.inMonth ? "" : "muted"} ${isWeekend ? "weekend" : ""} ${isSelected ? "side-day-active" : ""} ${isToday ? "side-day-today" : ""}`}
                  onClick={() => handleCalendarSelect(cell.date)}
                >
                  {cell.date.getDate()}
                  {taskDateKeys.has(dayKey) && <span className="side-day-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="side-nav-links">
            <button
              type="button"
              className={`side-link ${taskView === "today" ? "side-link-active" : ""}`}
              onClick={() => {
                setCurrentSection("tasks");
                setTaskView("today");
                setSelectedDate(todayDate);
                setCalendarMonth(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
              }}
            >
              Сегодня
            </button>
            <button
              type="button"
              className={`side-link ${taskView === "inbox" ? "side-link-active" : ""}`}
              onClick={() => {
                setCurrentSection("tasks");
                setTaskView("inbox");
              }}
            >
              Входящие
            </button>
            <button
              type="button"
              className={`side-link ${taskView === "overdue" ? "side-link-active" : ""}`}
              onClick={() => {
                setCurrentSection("tasks");
                setTaskView("overdue");
              }}
            >
              Просрочено
            </button>
            <button type="button" className={`side-link ${currentSection === "labels" ? "side-link-active" : ""}`} onClick={() => setCurrentSection("labels")}>Метки и цвета</button>
          </div>

          <div className="side-nav-section">
            <div className="side-nav-section-head">
              <span>Избранные проекты</span>
              <button type="button" aria-label="Добавить" onClick={() => openCreateProjectModal(null)}>＋</button>
            </div>
            <div className="projects-nav-list">
              {!favoriteProjects.length && <p className="projects-empty">Нет избранных проектов</p>}
              {favoriteProjects.map((project) => (
                <article key={`fav-${project.id}`} className="project-row">
                  <button type="button" className="project-main-btn">
                    <span className="project-folder-icon" aria-hidden="true">📁</span>
                    <span className="project-name">{project.name}</span>
                  </button>
                  <button
                    type="button"
                    className="project-menu-toggle"
                    aria-label="Меню проекта"
                    onClick={() => setProjectMenuId((prev) => (prev === project.id ? null : project.id))}
                  >
                    ⋯
                  </button>
                  {projectMenuId === project.id && (
                    <div className="project-item-menu" ref={projectMenuRef}>
                      <button type="button" className="project-menu-item" onClick={() => openRenameProjectModal(project)}>
                        ✎ Переименовать
                      </button>
                      <button
                        type="button"
                        className="project-menu-item"
                        onClick={() => {
                          openCreateProjectModal(project.id);
                          setProjectMenuId(null);
                        }}
                      >
                        ＋ Создать подпроект
                      </button>
                      <button type="button" className="project-menu-item" onClick={() => toggleProjectFavorite(project)}>
                        {project.is_favorite ? "☆ Убрать из избранного" : "★ Добавить в избранное"}
                      </button>
                      <button type="button" className="project-menu-item project-menu-item-danger" onClick={() => deleteProject(project)}>
                        🗑 Удалить
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="side-nav-section">
            <div className="side-nav-section-head">
              <span>Мои проекты</span>
              <button type="button" aria-label="Добавить" onClick={() => openCreateProjectModal(null)}>＋</button>
            </div>
            <div className="projects-nav-list">
              {!rootProjects.length && <p className="projects-empty">Добавьте первый проект</p>}
              {rootProjects.map((project) => {
                const childProjects = projectChildrenMap.get(String(project.id)) || [];
                return (
                  <div key={project.id}>
                    <article className="project-row">
                      <button type="button" className="project-main-btn">
                        <span className="project-folder-icon" aria-hidden="true">📁</span>
                        <span className="project-name">{project.name}</span>
                        {project.is_favorite ? <span className="project-favorite-mark" title="В избранном">★</span> : null}
                      </button>
                      <button
                        type="button"
                        className="project-menu-toggle"
                        aria-label="Меню проекта"
                        onClick={() => setProjectMenuId((prev) => (prev === project.id ? null : project.id))}
                      >
                        ⋯
                      </button>
                      {projectMenuId === project.id && (
                        <div className="project-item-menu" ref={projectMenuRef}>
                          <button type="button" className="project-menu-item" onClick={() => openRenameProjectModal(project)}>
                            ✎ Переименовать
                          </button>
                          <button
                            type="button"
                            className="project-menu-item"
                            onClick={() => {
                              openCreateProjectModal(project.id);
                              setProjectMenuId(null);
                            }}
                          >
                            ＋ Создать подпроект
                          </button>
                          <button type="button" className="project-menu-item" onClick={() => toggleProjectFavorite(project)}>
                            {project.is_favorite ? "☆ Убрать из избранного" : "★ Добавить в избранное"}
                          </button>
                          <button type="button" className="project-menu-item project-menu-item-danger" onClick={() => deleteProject(project)}>
                            🗑 Удалить
                          </button>
                        </div>
                      )}
                    </article>
                    {childProjects.map((child) => (
                      <article key={child.id} className="project-row project-row-sub">
                        <button type="button" className="project-main-btn">
                          <span className="project-folder-icon" aria-hidden="true">📂</span>
                          <span className="project-name">{child.name}</span>
                          {child.is_favorite ? <span className="project-favorite-mark" title="В избранном">★</span> : null}
                        </button>
                        <button
                          type="button"
                          className="project-menu-toggle"
                          aria-label="Меню подпроекта"
                          onClick={() => setProjectMenuId((prev) => (prev === child.id ? null : child.id))}
                        >
                          ⋯
                        </button>
                        {projectMenuId === child.id && (
                          <div className="project-item-menu" ref={projectMenuRef}>
                            <button type="button" className="project-menu-item" onClick={() => openRenameProjectModal(child)}>
                              ✎ Переименовать
                            </button>
                            <button
                              type="button"
                              className="project-menu-item"
                              onClick={() => {
                                openCreateProjectModal(child.id);
                                setProjectMenuId(null);
                              }}
                            >
                              ＋ Создать подпроект
                            </button>
                            <button type="button" className="project-menu-item" onClick={() => toggleProjectFavorite(child)}>
                              {child.is_favorite ? "☆ Убрать из избранного" : "★ Добавить в избранное"}
                            </button>
                            <button type="button" className="project-menu-item project-menu-item-danger" onClick={() => deleteProject(child)}>
                              🗑 Удалить
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                );
              })}
            </div>
            {projectsError && <p className="error auth-error">{projectsError}</p>}
          </div>
        </>
        )}
      </aside>

      <section className="board">
        <header className="board-head">
          <div className="board-title-wrap">
            <button
              className={`tool-btn tool-icon-btn nav-toggle-btn ${isNavOpen ? "nav-toggle-btn-open" : ""}`}
              type="button"
              onClick={() => setIsNavOpen((value) => !value)}
              aria-label={isNavOpen ? "Скрыть меню" : "Показать меню"}
              title={isNavOpen ? "Скрыть меню" : "Показать меню"}
            >
              <svg className="tool-icon-svg nav-toggle-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path d="M19 6v12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M8 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {currentSection === "calendar" ? (
              <div className="calendar-top-controls">
                <button
                  type="button"
                  className="month-nav-btn"
                  onClick={() => {
                    const now = new Date();
                    const day = startOfDay(now);
                    setSelectedDate(day);
                    setCalendarMonth(new Date(day.getFullYear(), day.getMonth(), 1));
                  }}
                >
                  Сегодня
                </button>
                <button
                  type="button"
                  className="month-arrow"
                  onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="month-arrow"
                  onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                >
                  ›
                </button>
                <h1>{monthTitle}</h1>
              </div>
            ) : currentSection === "boards" ? (
              isEditingBoardName ? (
                <input
                  autoFocus
                  className="board-title-input"
                  value={boardNameDraft}
                  onChange={(event) => setBoardNameDraft(event.target.value)}
                  onBlur={saveBoardName}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      saveBoardName();
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setIsEditingBoardName(false);
                      setBoardNameDraft(activeBoard?.name || "");
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="board-title-edit"
                  onClick={() => setIsEditingBoardName(true)}
                  title="Редактировать название доски"
                >
                  {boardTitle}
                </button>
              )
            ) : (
              <h1>{boardTitle}</h1>
            )}
          </div>
          <div className="board-tools">
            {currentSection === "team" ? (
              <button type="button" className="team-add-btn" onClick={openAddEmployeeModal}>
                <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M4.8 19c.5-2.4 2.6-4 5.2-4s4.7 1.6 5.2 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M18 8v6M15 11h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Добавить сотрудника
              </button>
            ) : currentSection === "boards" ? null : (
              <>
                <button
                  className={`tool-btn tool-icon-btn ${isTopFilterOpen ? "tool-btn-active" : ""}`}
                  type="button"
                  aria-label="Фильтр"
                  title="Фильтр"
                  onClick={() => {
                    setIsTopFilterOpen((v) => !v);
                    setIsTopSortOpen(false);
                    setIsTopMoreOpen(false);
                  }}
                >
                  <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M4 6h16l-6.5 7.2V19l-3 1v-6.8Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </button>
                {currentSection !== "calendar" && (
                  <button
                    className={`tool-btn tool-icon-btn ${isTopSortOpen ? "tool-btn-active" : ""}`}
                    type="button"
                    aria-label="Сортировка"
                    title="Сортировка"
                    onClick={() => {
                      setIsTopSortOpen((v) => !v);
                      setIsTopFilterOpen(false);
                      setIsTopMoreOpen(false);
                    }}
                  >
                    <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                      <path d="M8 4v14m0 0-3-3m3 3 3-3M16 20V6m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
                {currentSection !== "calendar" && (
                  <button
                    className={`tool-btn tool-icon-btn ${isTopMoreOpen ? "tool-btn-active" : ""}`}
                    type="button"
                    aria-label="Еще"
                    title="Еще"
                    onClick={() => {
                      setIsTopMoreOpen((v) => !v);
                      setIsTopFilterOpen(false);
                      setIsTopSortOpen(false);
                    }}
                  >
                    <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                      <circle cx="6" cy="12" r="1.8" fill="currentColor" />
                      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
                      <circle cx="18" cy="12" r="1.8" fill="currentColor" />
                    </svg>
                  </button>
                )}
                {showTimeRail && (
                  <button
                    className={`tool-btn tool-icon-btn time-toggle-btn ${isTimeRailOpen ? "" : "time-toggle-btn-collapsed"}`}
                    type="button"
                    aria-label={isTimeRailOpen ? "Скрыть панель времени" : "Показать панель времени"}
                    title={isTimeRailOpen ? "Скрыть панель времени" : "Показать панель времени"}
                    onClick={() => setIsTimeRailOpen((value) => !value)}
                  >
                    <svg className="tool-icon-svg time-toggle-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
                      <path d="M5 6v12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M17 7l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {(currentSection === "tasks" || currentSection === "tasks_legacy") && (isTopFilterOpen || isTopSortOpen || isTopMoreOpen) && (
          <div className="top-tools-panel">
            {isTopFilterOpen && (
              <div className="top-tools-row">
                <button type="button" className={`boards-filter-chip ${filterStatus === "all" ? "boards-filter-chip-active" : ""}`} onClick={() => setFilterStatus("all")}>
                  Все
                </button>
                <button type="button" className={`boards-filter-chip ${filterStatus === "todo" ? "boards-filter-chip-active" : ""}`} onClick={() => setFilterStatus("todo")}>
                  To Do
                </button>
                <button type="button" className={`boards-filter-chip ${filterStatus === "in_progress" ? "boards-filter-chip-active" : ""}`} onClick={() => setFilterStatus("in_progress")}>
                  In Progress
                </button>
                <button type="button" className={`boards-filter-chip ${filterStatus === "done" ? "boards-filter-chip-active" : ""}`} onClick={() => setFilterStatus("done")}>
                  Done
                </button>
              </div>
            )}
            {isTopSortOpen && (
              <div className="top-tools-row">
                <button type="button" className={`boards-filter-chip ${taskSortOrder === "asc" ? "boards-filter-chip-active" : ""}`} onClick={() => setTaskSortOrder("asc")}>
                  По времени ↑
                </button>
                <button type="button" className={`boards-filter-chip ${taskSortOrder === "desc" ? "boards-filter-chip-active" : ""}`} onClick={() => setTaskSortOrder("desc")}>
                  По времени ↓
                </button>
              </div>
            )}
            {isTopMoreOpen && (
              <div className="top-tools-row">
                <button type="button" className="btn btn-ghost" onClick={() => setIsSearchOpen(true)}>
                  Поиск
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setCurrentSection("calendar")}>
                  Календарь
                </button>
                <button type="button" className="btn btn-danger" onClick={onLogout}>
                  Выйти
                </button>
              </div>
            )}
          </div>
        )}

        {currentSection === "tasks" && (
        <form className="quick-add" onSubmit={createQuickTask}>
          <span>＋</span>
          <input
            type="text"
            placeholder="Добавить задачу"
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            maxLength={255}
          />
          {quickTitle.trim() && (
            <div className="quick-add-actions">
              <button
                type="button"
                className={`quick-action-btn date-btn ${quickAssigneeEmployeeIds.length ? "quick-action-btn-date-active" : ""}`}
                aria-label="Исполнитель"
                title="Исполнитель"
                onClick={(e) => openEmployeePickerFromEvent("quick", e)}
              >
                {quickAssigneeEmployeeIds.length ? (
                  <span
                    role="button"
                    tabIndex={0}
                    className="date-clear"
                    aria-label="Сбросить сотрудников"
                    title="Сбросить сотрудников"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickAssigneeEmployeeIds([]);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setQuickAssigneeEmployeeIds([]);
                      }
                    }}
                  >
                    ×
                  </span>
                ) : null}
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path
                    d="M5 19c.7-3 3.1-4.8 7-4.8s6.3 1.8 7 4.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className={`quick-action-btn date-btn ${quickDueDate ? "quick-action-btn-date-active" : ""}`}
                aria-label="Дата"
                title="Дата"
                onClick={(e) => openDatePickerFromEvent("quick", e)}
              >
                {quickDueDate ? (
                  <span
                    role="button"
                    tabIndex={0}
                    className="date-clear"
                    aria-label="Сбросить дату"
                    title="Сбросить дату"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickDueDate(null);
                      setQuickDateSelection(null);
                      setQuickDateAutoDisabled(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setQuickDueDate(null);
                        setQuickDateSelection(null);
                        setQuickDateAutoDisabled(true);
                      }
                    }}
                  >
                    ×
                  </span>
                ) : null}
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              <button type="button" className="quick-action-btn" aria-label="Повтор" title="Повтор" onClick={() => notify("Повторы пока не реализованы")}>
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path
                    d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className={`quick-action-btn date-btn ${quickProjectId ? "quick-action-btn-date-active" : ""}`}
                aria-label="Проект"
                title="Проект"
                onClick={(e) => openProjectPickerFromEvent("quick", e)}
              >
                {quickProjectId ? (
                  <span
                    role="button"
                    tabIndex={0}
                    className="date-clear"
                    aria-label="Сбросить проект"
                    title="Сбросить проект"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickProjectId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setQuickProjectId(null);
                      }
                    }}
                  >
                    ×
                  </span>
                ) : null}
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M4 8h6l2 2h8v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className={`quick-action-btn date-btn ${quickTagNames.length ? "quick-action-btn-date-active" : ""}`} aria-label="Метки" title="Метки" onClick={(e) => openLabelPickerFromEvent("quick", e)}>
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M20 13l-7 7-9-9V4h7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
                </svg>
              </button>
              <div className="color-popover-wrap">
                <button
                  type="button"
                  className={`quick-action-btn ${quickColor ? "quick-action-btn-active" : ""}`}
                  aria-label="Цвет"
                  title="Цвет"
                  onClick={() => setIsQuickColorOpen((v) => !v)}
                >
                  {quickColor ? <span className={`color-indicator-dot color-indicator-dot-sm task-color-${quickColor}`} aria-hidden="true" /> : null}
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M12 4c3.5 4.1 5.2 6.8 5.2 9a5.2 5.2 0 1 1-10.4 0c0-2.2 1.7-4.9 5.2-9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
                </button>
                {isQuickColorOpen && (
                  <div className="color-popover" role="dialog" aria-label="Выбор цвета">
                    {colorPresets.map((preset) => (
                      <button
                        key={`quick-preset-${preset.id}`}
                        type="button"
                        className="color-preset-btn"
                        onClick={() => {
                          setQuickColor(preset.color || "");
                          setIsQuickColorOpen(false);
                        }}
                      >
                        <span className={`task-color-dot task-color-${preset.color}`} aria-hidden="true" />
                        <span>{preset.name}</span>
                      </button>
                    ))}
                    {["", ...TASK_COLOR_OPTIONS].map((value) => (
                      <button
                        key={value || "none"}
                        type="button"
                        className={`task-color-swatch ${quickColor === value ? "task-color-swatch-active" : ""} ${value ? `task-color-${value}` : "task-color-none"}`}
                        onClick={() => {
                          setQuickColor(value);
                          setIsQuickColorOpen(false);
                        }}
                        aria-label={value ? `Цвет ${value}` : "Без цвета"}
                        title={value ? `Цвет: ${value}` : "Без цвета"}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="quick-files-popover-wrap">
                <button
                  type="button"
                  className={`quick-action-btn ${quickFiles.length ? "quick-action-btn-date-active" : ""}`}
                  aria-label="Файлы"
                  title={quickFiles.length > 0 ? quickFiles.map((f) => f.name).join(", ") : "Файлы"}
                  onClick={() => {
                    if (quickFiles.length === 0) {
                      quickFileInputRef.current?.click();
                    } else {
                      setIsQuickFilesPopoverOpen((v) => !v);
                    }
                  }}
                >
                  {quickFiles.length > 0 && (
                    <span
                      role="button"
                      tabIndex={0}
                      className="date-clear"
                      onClick={(e) => { e.stopPropagation(); setQuickFiles([]); setIsQuickFilesPopoverOpen(false); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); setQuickFiles([]); setIsQuickFilesPopoverOpen(false); } }}
                    >
                      ×
                    </span>
                  )}
                  <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M8.5 12.5 14 7a3 3 0 1 1 4.2 4.2l-8 8a5 5 0 0 1-7.1-7.1l8-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {quickFiles.length > 0 && <span className="quick-files-count">{quickFiles.length}</span>}
                </button>
                {isQuickFilesPopoverOpen && quickFiles.length > 0 && (
                  <div className="quick-files-popover" role="dialog" aria-label="Прикрепленные файлы">
                    <ul className="quick-files-list">
                      {quickFiles.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <button
                            type="button"
                            className="quick-file-view-btn"
                            onClick={() => {
                              const url = URL.createObjectURL(file);
                              window.open(url, "_blank");
                              // Note: For a production app, consider revoking object URLs when no longer needed
                              // URL.revokeObjectURL(url);
                            }}
                          >
                            {file.name}
                          </button>
                          <button type="button" className="quick-file-remove-btn" onClick={(e) => { e.stopPropagation(); setQuickFiles((prev) => prev.filter((_, i) => i !== index)); }}>×</button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="quick-files-add-more-btn" onClick={() => quickFileInputRef.current?.click()}>
                      ＋ Добавить еще
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  multiple
                  ref={quickFileInputRef}
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const selected = Array.from(e.target.files || []);
                    if (selected.length + quickFiles.length > 5) {
                      setError("Можно прикрепить не более 5 файлов");
                      return;
                    }
                    setQuickFiles((prev) => [...prev, ...selected]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
          )}
        </form>
        )}

        {currentSection === "tasks" && error && <p className="error auth-error">{error}</p>}

        {currentSection === "tasks" && (
          <section className="inbox-list">
            {visibleTasks.map((task) => {
              const wf = task.workflow_status || "not_started";
              const done = task.status === "done";
              const dueMeta = formatInboxDueMeta(task.due_date);
              const delegatedAssignees = getDelegatedAssigneesForTask(task);
              const isReorderView = ["inbox", "today", "overdue"].includes(taskView);

              return (
                <article
                  key={task.id}
                  className={`inbox-item ${task.parent_task_id ? "inbox-item-subtask" : ""} ${done ? "inbox-item-done" : ""} ${inboxDragOverTaskId === task.id ? "inbox-item-drag-over" : ""}`}
                  onDragOver={(e) => {
                    if (!isReorderView || !inboxReorderDragId || inboxReorderDragId === task.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setInboxDragOverTaskId(task.id);
                  }}
                  onDragLeave={() => setInboxDragOverTaskId((cur) => (cur === task.id ? null : cur))}
                  onDrop={async (e) => {
                    if (!isReorderView) return;
                    e.preventDefault();
                    const raw = e.dataTransfer.getData("text/plain");
                    const dragId = raw ? Number(raw) : inboxReorderDragId;
                    if (!Number.isFinite(dragId) || dragId === task.id) {
                      setInboxReorderDragId(null);
                      setInboxDragOverTaskId(null);
                      return;
                    }
                    const ids = visibleTasks.map((t) => t.id);
                    const from = ids.indexOf(dragId);
                    const to = ids.indexOf(task.id);
                    if (from < 0 || to < 0) return;
                    const next = [...ids];
                    next.splice(from, 1);
                    next.splice(to, 0, dragId);
                    try {
                      await reorderInboxTasks(next);
                    } catch (err) {
                      setError(err.message);
                    }
                    setInboxReorderDragId(null);
                    setInboxDragOverTaskId(null);
                  }}
                >
                  <button
                    type="button"
                    className={`inbox-drag-handle ${isReorderView ? "inbox-drag-handle-reorder" : "inbox-drag-handle-affordance"}`}
                    draggable={isReorderView}
                    title={isReorderView ? "Перетащить" : "Порядок: только во «Входящие», «Сегодня» и «Просроченные»"}
                    aria-label={isReorderView ? "Изменить порядок" : "Ручка задачи"}
                    onDragStart={(e) => {
                      if (!isReorderView) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(task.id));
                      setInboxReorderDragId(task.id);
                    }}
                    onDragEnd={() => {
                      setInboxReorderDragId(null);
                      setInboxDragOverTaskId(null);
                    }}
                  >
                    <span className="inbox-drag-dots" aria-hidden="true">⋮⋮</span>
                  </button>
                  <div className="inbox-item-inner">
                    <div className="inbox-item-main">
                      <div className="inbox-status-block">
                        <button
                          type="button"
                          className={`inbox-workflow-trigger ${done ? "inbox-workflow-trigger-done" : `inbox-wf-${wf}`}`}
                          title={done ? "Статус и завершение" : "Статус"}
                          aria-haspopup="menu"
                          aria-expanded={taskWorkflowMenuTaskId === task.id}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setTaskRowMoreMenuTaskId(null);
                            setTaskWorkflowMenuTaskId((cur) => (cur === task.id ? null : task.id));
                          }}
                        >
                          {done ? (
                            <span className="inbox-workflow-trigger-check" aria-hidden="true">✓</span>
                          ) : (
                            <span className="inbox-workflow-trigger-inner" aria-hidden="true" />
                          )}
                        </button>
                        {taskWorkflowMenuTaskId === task.id ? (
                          <div className="task-workflow-popover" role="menu">
                            {TASK_WORKFLOW_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                role="menuitem"
                                className={`task-workflow-item ${!done && wf === opt.id ? "task-workflow-item-active" : ""}`}
                                onClick={() => applyTaskWorkflow(task, opt.id)}
                              >
                                <span className={`task-workflow-icon task-workflow-icon-${opt.id}`} aria-hidden="true" />
                                <span>{opt.label}</span>
                              </button>
                            ))}
                            <div className="task-workflow-popover-divider" role="separator" />
                            <button
                              type="button"
                              role="menuitem"
                              className={`task-workflow-item task-workflow-item-complete ${done ? "task-workflow-item-active" : ""}`}
                              onClick={() => toggleInboxTaskComplete(task)}
                            >
                              <span className="task-workflow-icon task-workflow-icon-done" aria-hidden="true">
                                <svg className="task-workflow-done-tick" viewBox="0 0 16 16" role="img" aria-hidden="true">
                                  <path
                                    d="M3.5 8.2 6.5 11.2 12.5 4.8"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              </span>
                              <span>{done ? "Снять завершение" : "Завершено"}</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                      <div className="inbox-text">
                        <div className="inbox-title-row">
                          {task.color ? <span className={`task-color-dot task-color-${task.color}`} aria-hidden="true" /> : null}
                          <p className={done ? "inbox-title-done" : ""}>{task.title}</p>
                        </div>
                        {dueMeta ? (
                          <small className="inbox-due-inline">
                            <span className="inbox-due-cal" aria-hidden="true">📅</span>
                            {dueMeta}
                          </small>
                        ) : null}
                        {delegatedAssignees.length > 0 ? (
                          <div className="task-access-row task-access-row-below-date">
                            {delegatedAssignees.map((member) => (
                              <span key={member.id} className="task-access-chip" title={`Поручено: ${member.full_name} (${member.email})`}>
                                {getNameInitials(member.full_name)}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {String(task.description || "").trim() ? <small className="inbox-desc">{task.description}</small> : null}
                        {!!(task.tags && task.tags.length) && (
                          <div className="task-tags-row">
                            {task.tags.slice(0, 6).map((tag) => (
                              <span key={tag} className="task-tag-chip">#{tag}</span>
                            ))}
                          </div>
                        )}
                        {Array.isArray(task.attachments) && task.attachments.length ? (
                          <div className="inbox-files-block">
                            <span className="inbox-files-label">Файлы:</span>
                            <div className="inbox-files-chips">
                              {task.attachments.map((file) => (
                                <button
                                  key={file.id}
                                  type="button"
                                  className="inbox-file-chip"
                                  title="Открыть или скачать"
                                  onClick={() => openTaskAttachment(task.id, file.id, file.original_name)}
                                >
                                  📎 {file.original_name}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="inbox-item-actions inbox-item-actions-bar">
                      <button
                        type="button"
                        className="inbox-toolbar-btn"
                        title="Поручить"
                        aria-label="Поручить"
                        onClick={(ev) => openEmployeePickerForTaskRow(task, ev)}
                      >
                        <svg className="inbox-toolbar-svg" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4 0-7 2-7 4v1h14v-1c0-2-3-4-7-4Z" fill="currentColor" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="inbox-toolbar-btn"
                        title="Дата и время"
                        aria-label="Дата и время"
                        onClick={(ev) => openDatePickerForTaskRow(task, ev)}
                      >
                        <svg className="inbox-toolbar-svg" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M7 3v2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2V3h-2v2H9V3H7Zm-2 8h14v8H5v-8Zm2-4h10v2H7V7Z" fill="currentColor" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="inbox-toolbar-btn"
                        title="Подзадача"
                        aria-label="Создать подзадачу"
                        onClick={() => openCreateSubtaskModal(task)}
                      >
                        <svg className="inbox-toolbar-svg" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 6h8v2H4V6Zm0 5h6v2H4v-2Zm10 0h6v6h-6v-6Zm2 2v2h2v-2h-2ZM4 16h8v2H4v-2Z" fill="currentColor" />
                        </svg>
                      </button>
                      <div className="inbox-toolbar-more-wrap">
                        <button
                          type="button"
                          className={`inbox-toolbar-btn ${taskRowMoreMenuTaskId === task.id ? "inbox-toolbar-btn-active" : ""}`}
                          title="Ещё"
                          aria-label="Меню"
                          aria-expanded={taskRowMoreMenuTaskId === task.id}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setTaskWorkflowMenuTaskId(null);
                            setTaskRowMoreMenuTaskId((cur) => (cur === task.id ? null : task.id));
                          }}
                        >
                          <svg className="inbox-toolbar-svg" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M6 11a2 2 0 1 1 0 .01V11Zm6 0a2 2 0 1 1 0 .01V11Zm6 0a2 2 0 1 1 0 .01V11Z" fill="currentColor" />
                          </svg>
                        </button>
                        {taskRowMoreMenuTaskId === task.id ? (
                          <div className="task-row-more-menu" role="menu">
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={() => patchTaskDueTomorrow(task)}>
                              <span className="task-row-more-ic" aria-hidden="true">⎘</span>
                              На завтра
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={(ev) => { setTaskRowMoreMenuTaskId(null); openDatePickerForTaskRow(task, ev); }}>
                              <span className="task-row-more-ic" aria-hidden="true">▦</span>
                              Выбрать дату
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={() => { setTaskRowMoreMenuTaskId(null); duplicateTask(task); }}>
                              <span className="task-row-more-ic" aria-hidden="true">⎘</span>
                              Копировать
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={() => { setTaskRowMoreMenuTaskId(null); cutTaskToClipboard(task); }}>
                              <span className="task-row-more-ic" aria-hidden="true">✂</span>
                              Вырезать
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={async () => { setTaskRowMoreMenuTaskId(null); try { await patchTaskFields(task.id, { is_unread: true }); notify("Отмечено как непрочитанное"); } catch (err) { setError(err.message); } }}>
                              <span className="task-row-more-ic" aria-hidden="true">◐</span>
                              Отметить непрочитанной
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={() => { setTaskRowMoreMenuTaskId(null); copyTaskToBoard(task); }}>
                              <span className="task-row-more-ic" aria-hidden="true">▦</span>
                              Копировать в доску
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={async () => { setTaskRowMoreMenuTaskId(null); try { await navigator.clipboard.writeText(taskDeepLink(task.id)); notify("Ссылка скопирована"); } catch (err) { setError(err.message); } }}>
                              <span className="task-row-more-ic" aria-hidden="true">🔗</span>
                              Копировать ссылку на задачу
                            </button>
                            <button type="button" className="task-row-more-item" role="menuitem" onClick={() => { setTaskRowMoreMenuTaskId(null); window.open(googleCalendarUrlForTask(task), "_blank", "noopener,noreferrer"); }}>
                              <span className="task-row-more-ic" aria-hidden="true">＋</span>
                              Добавить в Google календарь
                            </button>
                            <button type="button" className="task-row-more-item task-row-more-item-danger" role="menuitem" onClick={() => { setTaskRowMoreMenuTaskId(null); deleteTask(task.id); }}>
                              <span className="task-row-more-ic" aria-hidden="true">🗑</span>
                              Удалить
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {currentSection === "calendar" && (
          <section className="month-calendar">
            <div className="month-grid-head">
              {weekDays.map((day, index) => (
                <div key={day} className={`month-weekday ${index > 4 ? "weekend" : ""}`}>{day}</div>
              ))}
            </div>
            <div className="month-grid">
              {calendarCells.map((item, index) => {
                const weekday = index % 7;
                const isWeekend = weekday === 5 || weekday === 6;
                const isToday = isSameDay(item.date, todayDate);
                const key = dateKey(startOfDay(item.date));
                return (
                  <button
                    type="button"
                    key={`${item.date.toISOString()}-${index}`}
                    className={`month-cell ${item.inMonth ? "" : "muted"}`}
                    onClick={() => {
                      const normalized = startOfDay(item.date);
                      setSelectedDate(normalized);
                      if (normalized.getFullYear() !== calendarMonth.getFullYear() || normalized.getMonth() !== calendarMonth.getMonth()) {
                        setCalendarMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
                      }
                    }}
                  >
                    <span className={`month-day ${isWeekend ? "weekend" : ""} ${isToday ? "today" : ""}`}>{item.date.getDate()}</span>
                    {taskDateKeys.has(key) && <span className="month-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <div className="calendar-day-panel">
              <div className="calendar-day-head">
                <h3>{selectedDate ? formatDateWithWeekday(selectedDate) : "Выберите дату"}</h3>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    if (!selectedDate) return;
                    setCurrentSection("tasks");
                    setTaskView("date");
                  }}
                  disabled={!selectedDate}
                >
                  Открыть список
                </button>
              </div>
              {!tasksForSelectedDate.length ? (
                <p className="empty">На этот день задач нет.</p>
              ) : (
                <div className="calendar-day-list">
                  {tasksForSelectedDate.map((task) => (
                    <div key={task.id} className="calendar-task">
                      <p className="calendar-task-title">{task.title}</p>
                      <small className="calendar-task-time">{formatDueDate(task.due_date)}</small>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {currentSection === "boards" && (
          <section className="boards-page">
            <div className="boards-header">
              <div className="boards-header-actions">
                <button
                  className={`tool-btn tool-icon-btn ${isBoardsSearchOpen ? "tool-btn-active" : ""}`}
                  type="button"
                  aria-label="Поиск"
                  title="Поиск"
                  onClick={() => {
                    setIsBoardsSearchOpen((value) => !value);
                    setIsBoardsFilterOpen(false);
                    setIsBoardsSettingsOpen(false);
                    setIsBoardsPeopleOpen(false);
                  }}
                >
                  <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <circle cx="11" cy="11" r="5.7" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  className={`tool-btn tool-icon-btn ${isBoardsPeopleOpen ? "tool-btn-active" : ""}`}
                  type="button"
                  aria-label="Участники"
                  title="Участники"
                  onClick={() => {
                    setIsBoardsPeopleOpen((value) => !value);
                    setIsBoardsSearchOpen(false);
                    setIsBoardsFilterOpen(false);
                    setIsBoardsSettingsOpen(false);
                  }}
                >
                  <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle cx="16" cy="10" r="2.3" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M4.8 19c.5-2.4 2.6-4 5.2-4s4.7 1.6 5.2 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  className={`tool-btn tool-icon-btn ${isBoardsFilterOpen ? "tool-btn-active" : ""}`}
                  type="button"
                  aria-label="Фильтр"
                  title="Фильтр"
                  onClick={() => {
                    setIsBoardsFilterOpen((value) => !value);
                    setIsBoardsSearchOpen(false);
                    setIsBoardsPeopleOpen(false);
                    setIsBoardsSettingsOpen(false);
                  }}
                >
                  <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M4 6h16l-6.5 7.2V19l-3 1v-6.8Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  className={`tool-btn tool-icon-btn ${isBoardsSettingsOpen ? "tool-btn-active" : ""}`}
                  type="button"
                  aria-label="Настройки"
                  title="Настройки"
                  onClick={() => {
                    setIsBoardsSettingsOpen((value) => !value);
                    setIsBoardsSearchOpen(false);
                    setIsBoardsPeopleOpen(false);
                    setIsBoardsFilterOpen(false);
                  }}
                >
                  <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M4 12h2m12 0h2M12 4v2m0 12v2M6.3 6.3l1.4 1.4m8.6 8.6 1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>

            {boardsError && <p className="error auth-error">{boardsError}</p>}
            {boardsLoading && <p className="hint">Загрузка досок...</p>}

            {isBoardsSearchOpen && (
              <div className="boards-search-row">
                <input
                  className="boards-search-input"
                  type="text"
                  placeholder="Поиск по карточкам"
                  value={boardsSearch}
                  onChange={(e) => setBoardsSearch(e.target.value)}
                />
              </div>
            )}

            {isBoardsFilterOpen && (
              <div className="boards-filter-row">
                <button
                  type="button"
                  className={`boards-filter-chip ${boardsFilter === "all" ? "boards-filter-chip-active" : ""}`}
                  onClick={() => setBoardsFilter("all")}
                >
                  Все
                </button>
                <button
                  type="button"
                  className={`boards-filter-chip ${boardsFilter === "with_description" ? "boards-filter-chip-active" : ""}`}
                  onClick={() => setBoardsFilter("with_description")}
                >
                  С описанием
                </button>
                <button
                  type="button"
                  className={`boards-filter-chip ${boardsFilter === "without_description" ? "boards-filter-chip-active" : ""}`}
                  onClick={() => setBoardsFilter("without_description")}
                >
                  Без описания
                </button>
              </div>
            )}

            {isBoardsPeopleOpen && (
              <div className="boards-people-row">
                <p className="boards-people-title">Участники</p>
                <div className="boards-people-list">
                  {filteredTeamMembers.slice(0, 12).map((member) => (
                    <span key={member.id} className="boards-people-chip" title={member.email}>
                      {getNameInitials(member.full_name)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {isBoardsSettingsOpen && (
              <div className="boards-settings-row">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setIsEditingBoardName(true);
                    setIsBoardsSettingsOpen(false);
                  }}
                  disabled={!activeBoardId}
                >
                  Переименовать
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={deleteActiveBoard}
                  disabled={!activeBoardId}
                >
                  Удалить доску
                </button>
              </div>
            )}
            <div className="boards-grid">
              {filteredBoardColumns.map((column) => (
                <article
                  key={column.id}
                  className="board-column"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!draggedBoardCardId) return;
                    moveBoardCard(draggedBoardCardId, column.id);
                    setDraggedBoardCardId(null);
                  }}
                >
                  <h3>{column.title}</h3>
                  <p>Карточек: {Array.isArray(column.cards) ? column.cards.length : 0}</p>
                  <div className="board-cards">
                    {(Array.isArray(column.cards) ? column.cards : []).map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="board-card"
                        draggable
                        onDragStart={() => setDraggedBoardCardId(card.id)}
                        onDragEnd={() => setDraggedBoardCardId(null)}
                        onClick={() => openEditCard(card)}
                        title="Открыть карточку"
                      >
                        <p className="board-card-title">{card.title}</p>
                        {card.description ? <p className="board-card-desc">{card.description}</p> : null}
                      </button>
                    ))}
                    {!Array.isArray(column.cards) || !column.cards.length ? <p className="empty">Пусто</p> : null}
                  </div>
                  <button type="button" className="board-add-card" onClick={() => openCreateCard(column.id)}>
                    Добавить карточку ＋
                  </button>
                </article>
              ))}
              <article className="board-column board-column-create">
                <button
                  type="button"
                  className="board-add-column"
                  onClick={openAddColumn}
                  disabled={!activeBoardId}
                >
                  Добавить колонку ＋
                </button>
              </article>
            </div>
          </section>
        )}

        {currentSection === "team" && (
          <section className="team-page">
            <div className="team-search-row">
              <label className="team-search" aria-label="Поиск сотрудника">
                <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <circle cx="11" cy="11" r="5.7" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder="Поиск по имени или email адресу"
                  value={teamSearch}
                  onChange={(event) => setTeamSearch(event.target.value)}
                />
              </label>
            </div>
            {teamNotice && <p className="team-notice">{teamNotice}</p>}

            {filteredTeamMembers.map((member) => (
              <article
                key={member.id}
                className="team-item team-item-clickable"
                role="button"
                tabIndex={0}
                onClick={() => openMemberModal(member)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openMemberModal(member);
                  }
                }}
              >
                <div className="team-user">
                  <div className="team-avatar">{getNameInitials(member.full_name)}</div>
                  <div className="team-user-text">
                    <p className="team-name">
                      {member.full_name}
                      {member.is_online ? <span>В сети</span> : null}
                    </p>
                    <p className="team-email">{member.email}</p>
                  </div>
                </div>
                <div className="team-item-right">
                  <p className="team-role">
                    {member.role === "owner" ? "Владелец" : (member.role === "admin" ? "Админ" : "Сотрудник")}
                  </p>
                </div>
              </article>
            ))}
          </section>
        )}

        {currentSection === "labels" && (
          <section className="labels-page">
            <div className="labels-group">
              <div className="labels-group-head">
                <h3>Метки</h3>
                <button type="button" className="boards-add-btn" onClick={openCreateLabelPresetModal}>＋</button>
              </div>
              <div className="labels-chip-list">
                {labelPresets.map((item) => (
                  <div key={`label-${item.id}`} className="labels-chip-row">
                    <button type="button" className={`labels-chip task-color-${item.color}`}>🏷 {item.name}</button>
                    <button type="button" className="labels-icon-btn" onClick={() => openEditLabelPresetModal(item)}>✎</button>
                    <button type="button" className="labels-icon-btn labels-icon-btn-danger" onClick={() => deleteLabelPreset(item.id)}>🗑</button>
                  </div>
                ))}
                {!labelPresets.length && <p className="empty">Пока нет меток</p>}
              </div>
            </div>

            <div className="labels-group">
              <div className="labels-group-head">
                <h3>Цвета</h3>
                <button type="button" className="boards-add-btn" onClick={openCreateColorPresetModal}>＋</button>
              </div>
              <div className="labels-chip-list">
                {colorPresets.map((item) => (
                  <div key={`color-${item.id}`} className="labels-chip-row labels-chip-row-wide">
                    <button type="button" className={`labels-chip task-color-${item.color}`}>🩸 {item.name}</button>
                    <button type="button" className="labels-icon-btn" onClick={() => openEditColorPresetModal(item)}>✎</button>
                    <button type="button" className="labels-icon-btn labels-icon-btn-danger" onClick={() => deleteColorPreset(item.id)}>🗑</button>
                  </div>
                ))}
                {!colorPresets.length && <p className="empty">Пока нет цветов</p>}
              </div>
            </div>
            {taskMetaError && <p className="error auth-error">{taskMetaError}</p>}
          </section>
        )}

        {currentSection === "tasks_legacy" && (!tasks.length ? (
          <section className="empty-main">
            <div className="empty-blob">📅</div>
            <h3>Здесь пока пусто</h3>
            <p>Создайте задачу, заполнив поле сверху.</p>
          </section>
        ) : (
          <section className="panel list-panel board-list">
            <div className="list-head">
              <h2>Мои задачи</h2>
              <div className="controls">
                <button className="btn btn-ghost" onClick={() => setViewMode("list")}>Список</button>
                <button className="btn btn-ghost" onClick={() => setViewMode("kanban")}>Kanban</button>
                <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>
                  <option value="all">Все статусы</option>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>
            </div>

            {viewMode === "list" && (
              <div className="task-list">
                {!filteredTasks.length && <p className="empty">Список задач пуст.</p>}
                {filteredTasks.map((task) => (
                  <TaskCard key={task.id} task={task} onToggle={toggleStatus} onDelete={deleteTask} />
                ))}
              </div>
            )}

            {viewMode === "kanban" && (
              <div className="kanban-grid">
                {kanbanStatuses.map((statusKey) => (
                  <section
                    key={statusKey}
                    className="kanban-column"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => onDropStatus(statusKey)}
                  >
                    <h3>{mapStatus(statusKey)}</h3>
                    <div className="kanban-cards">
                      {groupedTasks[statusKey].map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          onToggle={toggleStatus}
                          onDelete={deleteTask}
                          draggable
                          onDragStart={() => setDragTaskId(task.id)}
                        />
                      ))}
                      {!groupedTasks[statusKey].length && <p className="empty">Пусто</p>}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>
        ))}
      </section>

      {showTimeRail && (
      <aside className={`time-rail ${isTimeRailOpen ? "" : "time-rail-hidden"}`} ref={timeRailRef}>
        <button
          type="button"
          className="time-resizer"
          aria-label="Изменить ширину панели времени"
          disabled={!isTimeRailOpen}
          onMouseDown={(event) => {
            if (!isTimeRailOpen) return;
            resizeStartXRef.current = event.clientX;
            resizeStartWidthRef.current = timeRailWidth;
            setIsResizingTimeRail(true);
          }}
        />
        <div className="now-line" style={{ top: `${nowLineTop}px` }}>
          <span className="now-dot" />
        </div>
        {timeSlots.map((slot, slotIndex) => {
          const isHour = slot.endsWith(":00");
          return (
            <div
              key={slot}
              className={`time-grid-row ${isHour ? "hour-row" : "half-row"} ${scheduleSelection && slotIndex >= scheduleSelection.startIndex && slotIndex <= scheduleSelection.endIndex ? "time-grid-row-selected" : ""}`}
              data-index={slotIndex}
              onMouseDown={(event) => {
                if (currentSection !== "tasks") return;
                if (event.button !== 0) return;
                const idx = Number(event.currentTarget.dataset.index);
                if (!Number.isFinite(idx)) return;
                scheduleStartIndexRef.current = idx;
                setScheduleSelection({ startIndex: idx, endIndex: idx });
                setIsScheduleSelecting(true);
              }}
            >
              <div className="time-label">{isHour ? slot : ""}</div>
              <div className="time-cell" />
            </div>
          );
        })}
      </aside>
      )}

      {showProjectModal && (
        <div className="task-modal-overlay" onClick={() => setShowProjectModal(false)}>
          <section className="project-modal" onClick={(event) => event.stopPropagation()}>
            <header className="project-modal-head">
              <p>{projectEditId ? "Переименовать проект" : "Добавить проект"}</p>
              <button type="button" className="task-modal-close" onClick={() => setShowProjectModal(false)}>
                ✕
              </button>
            </header>
            <form className="project-modal-body" onSubmit={saveProject}>
              <input
                autoFocus
                type="text"
                placeholder="Введите название"
                value={projectForm.name}
                maxLength={255}
                onChange={(event) => setProjectForm((prev) => ({ ...prev, name: event.target.value }))}
              />
              <div className="project-modal-note">
                <p>Для чего нужны проекты</p>
                <ul>
                  <li>Группировать задачи по тематике для четкой структуры рабочих процессов.</li>
                  <li>Работать над задачами совместно для улучшения координации в команде.</li>
                  <li>Организовывать разные виды деятельности, такие как рабочие цели, личные планы и хобби.</li>
                </ul>
              </div>
              {projectFormError && <p className="error auth-error">{projectFormError}</p>}
              <div className="project-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showCreateModal && (
        <div className="task-modal-overlay" onClick={closeTaskModal}>
          <section className="task-modal" onClick={(event) => event.stopPropagation()}>
            <header className="task-modal-head">
              <p>{modalHeaderTitle}</p>
              <button type="button" className="task-modal-close" onClick={closeTaskModal}>
                ✕
              </button>
            </header>
            <div className="task-modal-content">
              <div className="task-modal-body">
                <input
                  type="text"
                  className="task-modal-title"
                  placeholder="Название задачи"
                  value={modalTitle}
                  onChange={(e) => setModalTitle(e.target.value)}
                  maxLength={255}
                />

                <label className="task-modal-label task-modal-label-with-icon">
                  <span className="task-modal-label-icon" aria-hidden="true">☰</span>
                  Описание
                </label>
                <textarea
                  className="task-modal-textarea"
                  placeholder="Введите текст"
                  value={modalDescription}
                  onChange={(e) => setModalDescription(e.target.value)}
                />

                <div className="task-modal-files">
                  <p className="task-modal-files-title">📎 Файлы</p>
                  <label className="task-modal-file-add">
                    ＋ Добавить файл
                    <input type="file" multiple onChange={onModalFileChange} />
                  </label>
                  <p className="task-modal-files-hint">Не более 5 файлов, каждый до 10 МБ</p>
                  {!!modalExistingAttachments.length && (
                    <ul className="task-modal-file-list task-modal-file-list-existing">
                      {modalExistingAttachments.map((file) => (
                        <li key={`existing-${file.id}`} className="task-modal-file-row">
                          <div className="task-modal-file-info">
                            <span className="task-modal-file-name">{file.original_name}</span>
                            {file.size_bytes ? (
                              <span className="task-modal-file-size">{formatFileSize(file.size_bytes)}</span>
                            ) : null}
                          </div>
                          <div className="task-modal-file-actions">
                            <button
                              type="button"
                              className="task-file-action-btn"
                              onClick={() => openTaskAttachment(editingTaskId, file.id, file.original_name)}
                            >
                              Открыть
                            </button>
                            <button
                              type="button"
                              className="task-file-action-btn"
                              onClick={() => downloadTaskAttachment(editingTaskId, file.id, file.original_name)}
                            >
                              Скачать
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!!modalFiles.length && (
                    <ul className="task-modal-file-list">
                      {modalFiles.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <span>{file.name}</span>
                          <button type="button" className="task-file-remove" onClick={() => removeModalFile(index)}>×</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <aside className="task-modal-side">
                <>
                    <button
                      type="button"
                      className={`task-modal-side-btn quick-action-btn date-btn ${modalAssigneeEmployeeIds.length ? "quick-action-btn-date-active" : ""}`}
                      aria-label="Исполнитель"
                      title="Исполнитель"
                      onClick={(e) => openEmployeePickerFromEvent("modal", e)}
                    >
                      {modalAssigneeEmployeeIds.length ? (
                        <span
                          role="button"
                          tabIndex={0}
                          className="date-clear"
                          aria-label="Сбросить сотрудников"
                          title="Сбросить сотрудников"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalAssigneeEmployeeIds([]);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setModalAssigneeEmployeeIds([]);
                            }
                          }}
                        >
                          ×
                        </span>
                      ) : null}
                      <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path
                          d="M5 19c.7-3 3.1-4.8 7-4.8s6.3 1.8 7 4.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="task-modal-side-btn quick-action-btn quick-action-btn-active date-btn"
                      aria-label="Дата"
                      title="Дата"
                      onClick={(e) => openDatePickerFromEvent("modal", e)}
                    >
                      {modalDueDate ? (
                        <span
                          role="button"
                          tabIndex={0}
                          className="date-clear"
                          aria-label="Сбросить дату"
                          title="Сбросить дату"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalDueDate(null);
                            setModalDateSelection(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setModalDueDate(null);
                              setModalDateSelection(null);
                            }
                          }}
                        >
                          ×
                        </span>
                      ) : null}
                      <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
                        <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className={`task-modal-side-btn quick-action-btn date-btn ${modalProjectId ? "quick-action-btn-date-active" : ""}`}
                      aria-label="Проект"
                      title="Проект"
                      onClick={(e) => openProjectPickerFromEvent("modal", e)}
                    >
                      {modalProjectId ? (
                        <span
                          role="button"
                          tabIndex={0}
                          className="date-clear"
                          aria-label="Сбросить проект"
                          title="Сбросить проект"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalProjectId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setModalProjectId(null);
                            }
                          }}
                        >
                          ×
                        </span>
                      ) : null}
                      <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <path d="M4 8h6l2 2h8v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button type="button" className={`task-modal-side-btn quick-action-btn date-btn ${normalizeTagsInput(modalTagsDraft).length ? "quick-action-btn-date-active" : ""}`} aria-label="Метки" title="Метки" onClick={(e) => openLabelPickerFromEvent("modal", e)}>
                      <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                        <path d="M20 13l-7 7-9-9V4h7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                        <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
                      </svg>
                    </button>
                    <div className="color-popover-wrap">
                      <button
                        type="button"
                        className={`task-modal-side-btn quick-action-btn ${modalColor ? "quick-action-btn-active" : ""}`}
                        aria-label="Цвет"
                        title="Цвет"
                        onClick={() => setIsModalColorOpen((v) => !v)}
                      >
                        {modalColor ? <span className={`color-indicator-dot task-color-${modalColor}`} aria-hidden="true" /> : null}
                        <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                          <path d="M12 4c3.5 4.1 5.2 6.8 5.2 9a5.2 5.2 0 1 1-10.4 0c0-2.2 1.7-4.9 5.2-9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                        </svg>
                      </button>
                      {isModalColorOpen && (
                        <div className="color-popover" role="dialog" aria-label="Выбор цвета">
                          {colorPresets.map((preset) => (
                            <button
                              key={`modal-preset-${preset.id}`}
                              type="button"
                              className="color-preset-btn"
                              onClick={() => {
                                setModalColor(preset.color || "");
                                setIsModalColorOpen(false);
                              }}
                            >
                              <span className={`task-color-dot task-color-${preset.color}`} aria-hidden="true" />
                              <span>{preset.name}</span>
                            </button>
                          ))}
                          {["", ...TASK_COLOR_OPTIONS].map((value) => (
                            <button
                              key={value || "none"}
                              type="button"
                              className={`task-color-swatch ${modalColor === value ? "task-color-swatch-active" : ""} ${value ? `task-color-${value}` : "task-color-none"}`}
                              onClick={() => {
                                setModalColor(value);
                                setIsModalColorOpen(false);
                              }}
                              aria-label={value ? `Цвет ${value}` : "Без цвета"}
                              title={value ? `Цвет: ${value}` : "Без цвета"}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                </>

                <div className="task-modal-actions">
                  <button type="button" className="task-modal-btn task-modal-cancel" onClick={closeTaskModal}>
                    ✕
                  </button>
                  <button
                    type="button"
                    className="task-modal-btn task-modal-submit"
                    onClick={createTaskFromModal}
                    disabled={!modalTitle.trim()}
                  >
                    ✓
                  </button>
                </div>
              </aside>
            </div>
          </section>
        </div>
      )}

      {showAddEmployeeModal && (
        <div className="task-modal-overlay" onClick={() => setShowAddEmployeeModal(false)}>
          <section className="team-modal" onClick={(event) => event.stopPropagation()}>
            <header className="team-modal-head">
              <p>Добавить сотрудника</p>
              <button type="button" className="task-modal-close" onClick={() => setShowAddEmployeeModal(false)}>
                ✕
              </button>
            </header>
            <form className="team-modal-body" onSubmit={addEmployee}>
              <label>
                Имя сотрудника:
                <input
                  type="text"
                  placeholder="Введите имя"
                  value={employeeForm.fullName}
                  maxLength={50}
                  onChange={(event) => setEmployeeForm((prev) => ({ ...prev, fullName: event.target.value }))}
                />
              </label>
              <p className="team-modal-hint">Осталось символов: {50 - employeeForm.fullName.length}</p>
              <label>
                Email:
                <input
                  type="email"
                  placeholder="Введите email"
                  value={employeeForm.email}
                  onChange={(event) => setEmployeeForm((prev) => ({ ...prev, email: removeCyrillic(event.target.value) }))}
                />
              </label>
              {employeeFormError && <p className="error auth-error">{employeeFormError}</p>}
              <div className="team-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Добавить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showDatePicker && (
        <div
          className="date-picker-popover"
          style={datePickerAnchor ? { top: `${datePickerAnchor.top}px`, left: `${datePickerAnchor.left}px` } : undefined}
        >
          <section className="date-picker">
            <div className="date-picker-tabs">
              <button
                type="button"
                className={`date-picker-tab ${datePickerTab === "date" ? "date-picker-tab-active" : ""}`}
                onClick={() => setDatePickerTab("date")}
              >
                Дата
              </button>
              <button
                type="button"
                className={`date-picker-tab ${datePickerTab === "period" ? "date-picker-tab-active" : ""}`}
                onClick={() => {
                  setDatePickerTab("period");
                  setDatePickerIntervalEnabled(false);
                }}
              >
                Период
              </button>
            </div>

            <div className="date-picker-shortcuts">
              <button
                type="button"
                className="date-picker-shortcut"
                onClick={() => {
                  const d = startOfDay(new Date());
                  setDatePickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setDatePickerDate(d);
                  setDatePickerRangeStart(d);
                  setDatePickerRangeEnd(d);
                }}
              >
                Сегодня
              </button>
              <button
                type="button"
                className="date-picker-shortcut"
                onClick={() => {
                  const d = startOfDay(new Date());
                  d.setDate(d.getDate() + 1);
                  setDatePickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setDatePickerDate(d);
                  setDatePickerRangeStart(d);
                  setDatePickerRangeEnd(d);
                }}
              >
                Завтра
              </button>
            </div>

            <div className="date-picker-month">
              <button
                type="button"
                className="date-picker-arrow"
                aria-label="Предыдущий месяц"
                onClick={() => setDatePickerMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
              >
                ‹
              </button>
              <p className="date-picker-title">{formatMonthTitleRu(datePickerMonth)}</p>
              <button
                type="button"
                className="date-picker-arrow"
                aria-label="Следующий месяц"
                onClick={() => setDatePickerMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
              >
                ›
              </button>
            </div>

            <div className="date-picker-weekdays">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                <span key={d} className={`date-picker-weekday ${d === "Сб" || d === "Вс" ? "weekend" : ""}`}>{d}</span>
              ))}
            </div>

            <div className="date-picker-grid">
              {(() => {
                const year = datePickerMonth.getFullYear();
                const month = datePickerMonth.getMonth();
                const first = new Date(year, month, 1);
                const shift = (first.getDay() + 6) % 7;
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const prevMonthDays = new Date(year, month, 0).getDate();

                const cells = [];
                for (let i = 0; i < 42; i += 1) {
                  let day;
                  let inMonth = true;
                  if (i < shift) {
                    day = prevMonthDays - shift + i + 1;
                    inMonth = false;
                  } else {
                    const currentDay = i - shift + 1;
                    if (currentDay <= daysInMonth) {
                      day = currentDay;
                    } else {
                      day = currentDay - daysInMonth;
                      inMonth = false;
                    }
                  }
                  const date = new Date(year, month + (inMonth ? 0 : (i < shift ? -1 : 1)), day);
                  const normalized = startOfDay(date);
                  const isSelected = datePickerTab === "period"
                    ? (normalized >= startOfDay(datePickerRangeStart) && normalized <= startOfDay(datePickerRangeEnd))
                    : isSameDay(normalized, datePickerDate);
                  const isStart = datePickerTab === "period" && isSameDay(normalized, datePickerRangeStart);
                  const isEnd = datePickerTab === "period" && isSameDay(normalized, datePickerRangeEnd);
                  const isToday = isSameDay(normalized, startOfDay(new Date()));
                  cells.push(
                    <button
                      key={`${normalized.toISOString()}-${i}`}
                      type="button"
                      className={`date-picker-day ${inMonth ? "" : "muted"} ${isSelected ? "selected" : ""} ${isStart ? "start" : ""} ${isEnd ? "end" : ""} ${isToday ? "today" : ""}`}
                      onClick={() => {
                        if (!inMonth) {
                          setDatePickerMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
                        }
                        if (datePickerTab === "period") {
                          const a = startOfDay(datePickerRangeStart);
                          const b = startOfDay(datePickerRangeEnd);
                          if (isSameDay(a, b)) {
                            const start = normalized < a ? normalized : a;
                            const end = normalized < a ? a : normalized;
                            setDatePickerRangeStart(start);
                            setDatePickerRangeEnd(end);
                          } else {
                            setDatePickerRangeStart(normalized);
                            setDatePickerRangeEnd(normalized);
                          }
                          return;
                        }
                        setDatePickerDate(normalized);
                      }}
                    >
                      {normalized.getDate()}
                    </button>
                  );
                }
                return cells;
              })()}
            </div>

            <div className="date-picker-bottom">
              {datePickerTab !== "period" && (
                <>
                  <div className="date-picker-interval">
                    <p>Интервал</p>
                    <button
                      type="button"
                      className={`date-picker-switch ${datePickerIntervalEnabled ? "on" : ""}`}
                      aria-label="Интервал"
                      onClick={() => setDatePickerIntervalEnabled((v) => !v)}
                    >
                      <span />
                    </button>
                  </div>
                  {datePickerIntervalEnabled && (
                    <div className="date-picker-times">
                      <input
                        type="time"
                        value={datePickerStartTime}
                        onChange={(e) => setDatePickerStartTime(e.target.value)}
                      />
                      <input
                        type="time"
                        value={datePickerEndTime}
                        onChange={(e) => setDatePickerEndTime(e.target.value)}
                      />
                    </div>
                  )}
                </>
              )}

              <button type="button" className="date-picker-save" onClick={applyDatePickerSelection}>
                Сохранить
              </button>
              <button type="button" className="date-picker-reset" onClick={resetDatePickerSelection}>
                Сбросить
              </button>
            </div>
          </section>
        </div>
      )}

      {showEmployeePicker && (
        <div
          className="date-picker-popover"
          style={employeePickerAnchor ? { top: `${employeePickerAnchor.top}px`, left: `${employeePickerAnchor.left}px` } : undefined}
        >
          <section className="employee-picker">
            <div className="employee-picker-head">
              <p>Сотрудники</p>
              <button
                type="button"
                className="employee-picker-clear"
                  onClick={clearEmployeePickerSelection}
              >
                Сбросить
              </button>
            </div>
            <div className="employee-picker-list">
              {assignableMembers.map((member) => {
                const isSelected = employeePickerDraftIds.includes(String(member.employee_pk));
                return (
                  <button
                    key={member.employee_pk}
                    type="button"
                    className={`employee-picker-item ${isSelected ? "employee-picker-item-selected" : ""}`}
                    onClick={() => toggleEmployeeFromPicker(member.employee_pk)}
                  >
                    <span className="employee-picker-name">{member.full_name}</span>
                    <span className="employee-picker-email">{member.email}</span>
                  </button>
                );
              })}
              {!assignableMembers.length && <p className="employee-picker-empty">Нет сотрудников для назначения</p>}
            </div>
            <div className="employee-picker-actions">
              <button type="button" className="date-picker-save" onClick={applyEmployeePickerSelection}>
                Сохранить
              </button>
            </div>
          </section>
        </div>
      )}

      {showProjectPicker && (
        <div
          className="date-picker-popover"
          style={projectPickerAnchor ? { top: `${projectPickerAnchor.top}px`, left: `${projectPickerAnchor.left}px` } : undefined}
        >
          <section className="project-picker">
            <div className="employee-picker-head">
              <p>Проект</p>
              <button
                type="button"
                className="employee-picker-clear"
                onClick={() => setProjectPickerDraftId(null)}
              >
                Сбросить
              </button>
            </div>
            <div className="project-picker-list">
              {projectPickerOptions.map((project) => {
                const isSelected = String(projectPickerDraftId || "") === String(project.id);
                return (
                  <button
                    key={project.id}
                    type="button"
                    className={`project-picker-item ${isSelected ? "employee-picker-item-selected" : ""}`}
                    onClick={() => setProjectPickerDraftId(project.id)}
                    style={{ paddingLeft: `${12 + project.level * 14}px` }}
                  >
                    <span className="project-picker-name">{project.name}</span>
                  </button>
                );
              })}
              {!projectPickerOptions.length && <p className="employee-picker-empty">Нет проектов</p>}
            </div>
            <div className="employee-picker-actions">
              <button type="button" className="date-picker-save" onClick={applyProjectPickerSelection}>
                Сохранить
              </button>
            </div>
          </section>
        </div>
      )}

      {showLabelPicker && (
        <div
          className="date-picker-popover"
          style={labelPickerAnchor ? { top: `${labelPickerAnchor.top}px`, left: `${labelPickerAnchor.left}px` } : undefined}
        >
          <section className="label-picker">
            <div className="employee-picker-head">
              <p>Метки</p>
              <button type="button" className="employee-picker-clear" onClick={() => setLabelPickerDraftNames([])}>
                Сбросить
              </button>
            </div>
            <div className="employee-picker-list">
              {labelPresets.map((item) => {
                const isSelected = labelPickerDraftNames.includes(item.name);
                return (
                  <button
                    key={`label-pick-${item.id}`}
                    type="button"
                    className={`employee-picker-item ${isSelected ? "employee-picker-item-selected" : ""}`}
                    onClick={() => toggleLabelFromPicker(item.name)}
                  >
                    <span className={`task-tag-chip task-color-${item.color}`}>#{item.name}</span>
                  </button>
                );
              })}
              {!labelPresets.length && <p className="employee-picker-empty">Нет сохраненных меток</p>}
            </div>
            <div className="employee-picker-actions">
              <button type="button" className="date-picker-save" onClick={applyLabelPickerSelection}>
                Сохранить
              </button>
            </div>
          </section>
        </div>
      )}

      {showLabelPresetModal && (
        <div className="task-modal-overlay" onClick={() => setShowLabelPresetModal(false)}>
          <section className="department-modal" onClick={(event) => event.stopPropagation()}>
            <header className="department-modal-head">
              <p>{labelPresetDraft.id ? "Изменить метку" : "Новая метка"}</p>
              <button type="button" className="task-modal-close" onClick={() => setShowLabelPresetModal(false)}>✕</button>
            </header>
            <form className="department-modal-body" onSubmit={saveLabelPreset}>
              <label className="department-modal-field">
                <input
                  type="text"
                  placeholder="Название метки"
                  value={labelPresetDraft.name}
                  onChange={(event) => setLabelPresetDraft((prev) => ({ ...prev, name: event.target.value }))}
                />
              </label>
              <div className="task-color-row">
                {TASK_COLOR_OPTIONS.map((value) => (
                  <button
                    key={`label-color-${value}`}
                    type="button"
                    className={`task-color-swatch task-color-${value} ${labelPresetDraft.color === value ? "task-color-swatch-active" : ""}`}
                    onClick={() => setLabelPresetDraft((prev) => ({ ...prev, color: value }))}
                  />
                ))}
              </div>
              <div className="department-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showColorPresetModal && (
        <div className="task-modal-overlay" onClick={() => setShowColorPresetModal(false)}>
          <section className="department-modal" onClick={(event) => event.stopPropagation()}>
            <header className="department-modal-head">
              <p>{colorPresetDraft.id ? "Изменить цвет" : "Новый цвет"}</p>
              <button type="button" className="task-modal-close" onClick={() => setShowColorPresetModal(false)}>✕</button>
            </header>
            <form className="department-modal-body" onSubmit={saveColorPreset}>
              <label className="department-modal-field">
                <input
                  type="text"
                  placeholder="Название цвета"
                  value={colorPresetDraft.name}
                  onChange={(event) => setColorPresetDraft((prev) => ({ ...prev, name: event.target.value }))}
                />
              </label>
              <div className="task-color-row">
                {TASK_COLOR_OPTIONS.map((value) => (
                  <button
                    key={`preset-color-${value}`}
                    type="button"
                    className={`task-color-swatch task-color-${value} ${colorPresetDraft.color === value ? "task-color-swatch-active" : ""}`}
                    onClick={() => setColorPresetDraft((prev) => ({ ...prev, color: value }))}
                  />
                ))}
              </div>
              <div className="department-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isMemberModalOpen && selectedMember && (
        <div className="task-modal-overlay" onClick={() => setIsMemberModalOpen(false)}>
          <section className="member-modal" onClick={(event) => event.stopPropagation()}>
            <header className="member-modal-head">
              <div className="member-modal-avatar">{getNameInitials(selectedMember.full_name)}</div>
              <div className="member-modal-title">
                {isEditingMemberName ? (
                  <input
                    autoFocus
                    className="member-modal-name-input"
                    value={memberNameDraft}
                    onChange={(event) => setMemberNameDraft(event.target.value)}
                    onBlur={saveMemberName}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        saveMemberName();
                      }
                      if (event.key === "Escape") {
                        event.preventDefault();
                        setIsEditingMemberName(false);
                        setMemberNameDraft(String(selectedMember.full_name || ""));
                      }
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="member-modal-name"
                    onClick={() => {
                      if (!canEditMembers && selectedMember.role !== "owner") return;
                      setIsEditingMemberName(true);
                    }}
                    title={(canEditMembers || selectedMember.role === "owner") ? "Изменить имя" : undefined}
                  >
                    {selectedMember.full_name}
                    {selectedMember.is_online ? <span className="member-modal-online">В сети</span> : null}
                  </button>
                )}
              </div>
              <button type="button" className="task-modal-close" onClick={() => setIsMemberModalOpen(false)}>
                ✕
              </button>
            </header>

            <div className="member-modal-body">
              <div className="member-modal-row">
                <div className="member-modal-label">
                  <span className="member-modal-icon" aria-hidden="true">✉</span>
                  Email
                </div>
                <div className="member-modal-value">{selectedMember.email}</div>
              </div>

              <div className="member-modal-row">
                <div className="member-modal-label">
                  <span className="member-modal-icon" aria-hidden="true">⌂</span>
                  Отдел
                </div>
                <select
                  className="member-modal-select"
                  value={String(selectedMember.department_id ?? "")}
                  onChange={(event) => updateSelectedMemberDepartment(event.target.value)}
                  disabled={!canEditMembers}
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>

              <div className="member-modal-row">
                <div className="member-modal-label">
                  <span className="member-modal-icon" aria-hidden="true">⚙</span>
                  Роль
                </div>
                {selectedMember.role === "owner" ? (
                  <div className="member-modal-value">Владелец</div>
                ) : (
                  <select
                    className="member-modal-select"
                    value={selectedMember.role === "admin" ? "admin" : "member"}
                    onChange={(event) => updateSelectedMemberRole(event.target.value)}
                    disabled={!canEditMembers}
                  >
                    <option value="member">Сотрудник</option>
                    <option value="admin">Админ</option>
                  </select>
                )}
              </div>

              {canEditMembers && selectedMember.role !== "owner" && (
                <button type="button" className="member-modal-danger" onClick={deleteSelectedMember}>
                  🗑 Удалить сотрудника
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {showAddDepartmentModal && (
        <div className="task-modal-overlay" onClick={() => setShowAddDepartmentModal(false)}>
          <section className="department-modal" onClick={(event) => event.stopPropagation()}>
            <header className="department-modal-head">
              <p>Добавить отдел</p>
              <button type="button" className="task-modal-close" onClick={() => setShowAddDepartmentModal(false)}>
                ✕
              </button>
            </header>
            <form className="department-modal-body" onSubmit={addDepartment}>
              <label className="department-modal-field">
                <input
                  type="text"
                  placeholder="Введите название отдела"
                  value={departmentForm.name}
                  maxLength={120}
                  onChange={(event) => setDepartmentForm({ name: event.target.value })}
                />
              </label>
              {departmentFormError && <p className="error auth-error">{departmentFormError}</p>}
              <div className="department-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showAddBoardModal && (
        <div className="task-modal-overlay" onClick={() => setShowAddBoardModal(false)}>
          <section className="department-modal" onClick={(event) => event.stopPropagation()}>
            <header className="department-modal-head">
              <p>Добавить доску</p>
              <button type="button" className="task-modal-close" onClick={() => setShowAddBoardModal(false)}>
                ✕
              </button>
            </header>
            <form className="department-modal-body" onSubmit={addBoard}>
              <label className="department-modal-field">
                <input
                  type="text"
                  placeholder="Введите название доски"
                  value={boardForm.name}
                  maxLength={120}
                  onChange={(event) => setBoardForm({ name: event.target.value })}
                />
              </label>
              {boardFormError && <p className="error auth-error">{boardFormError}</p>}
              <div className="department-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showAddColumnModal && (
        <div className="task-modal-overlay" onClick={() => setShowAddColumnModal(false)}>
          <section className="department-modal" onClick={(event) => event.stopPropagation()}>
            <header className="department-modal-head">
              <p>Добавить колонку</p>
              <button type="button" className="task-modal-close" onClick={() => setShowAddColumnModal(false)}>
                ✕
              </button>
            </header>
            <form className="department-modal-body" onSubmit={addColumn}>
              <label className="department-modal-field">
                <input
                  type="text"
                  placeholder="Введите название колонки"
                  value={columnForm.title}
                  maxLength={120}
                  onChange={(event) => setColumnForm({ title: event.target.value })}
                />
              </label>
              {columnFormError && <p className="error auth-error">{columnFormError}</p>}
              <div className="department-modal-actions">
                <button type="submit" className="btn btn-accent btn-continue">Сохранить</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showCardModal && (
        <div className="task-modal-overlay" onClick={() => setShowCardModal(false)}>
          <section className="task-modal" onClick={(event) => event.stopPropagation()}>
            <header className="task-modal-head">
              <p>{cardDraft.id ? "Карточка" : "Новая карточка"}</p>
              <button type="button" className="task-modal-close" onClick={() => setShowCardModal(false)}>
                ✕
              </button>
            </header>
            <form className="task-modal-content" onSubmit={saveCard}>
              <div className="task-modal-body">
                <input
                  type="text"
                  className="task-modal-title"
                  placeholder="Заголовок"
                  value={cardDraft.title}
                  onChange={(e) => setCardDraft((prev) => ({ ...prev, title: e.target.value }))}
                  maxLength={255}
                />
                <label className="task-modal-label task-modal-label-with-icon">
                  <span className="task-modal-label-icon" aria-hidden="true">☰</span>
                  Описание
                </label>
                <textarea
                  className="task-modal-textarea"
                  placeholder="Введите текст"
                  value={cardDraft.description}
                  onChange={(e) => setCardDraft((prev) => ({ ...prev, description: e.target.value }))}
                />
                {cardFormError && <p className="error auth-error">{cardFormError}</p>}
              </div>
              <aside className="task-modal-side">
                {cardDraft.id && (
                  <button
                    type="button"
                    className="task-modal-side-btn btn btn-danger"
                    onClick={() => {
                      deleteCard(cardDraft.id);
                      setShowCardModal(false);
                    }}
                  >
                    Удалить
                  </button>
                )}
                <button type="submit" className="task-modal-btn task-modal-submit" disabled={!String(cardDraft.title || "").trim()}>
                  <span aria-hidden="true">✓</span>
                  <span className="sr-only">Сохранить</span>
                </button>
              </aside>
            </form>
          </section>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          <button type="button" className="toast-close" aria-label="Закрыть уведомление" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}

      {isSearchOpen && (
        <div className="global-search-overlay" onClick={() => setIsSearchOpen(false)}>
          <section className="global-search-modal" onClick={(event) => event.stopPropagation()}>
            <div className="global-search-head">
              <label className="global-search-input-wrap" aria-label="Поиск">
                <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <circle cx="11" cy="11" r="5.7" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input autoFocus type="text" placeholder="Введите запрос" />
              </label>
              <button type="button" className="global-search-close" onClick={() => setIsSearchOpen(false)} aria-label="Закрыть">
                ✕
              </button>
            </div>
            <div className="global-search-empty">
              <div className="global-search-blob">🔭</div>
              <p>Поиск по задачам и карточкам</p>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function ProtectedRoute({ token, children }) {
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem(STORAGE_KEY) || "");
  const location = useLocation();
  const showFloatingBrand = !location.pathname.startsWith("/app");

  function handleAuth(nextToken) {
    localStorage.setItem(STORAGE_KEY, nextToken);
    setToken(nextToken);
  }

  function handleLogout() {
    localStorage.removeItem(STORAGE_KEY);
    setToken("");
  }

  return (
    <>
      <BackgroundShapes />
      {showFloatingBrand && <FloatingBrand />}
      <Routes>
        <Route path="/" element={<Navigate to={token ? "/app" : "/login"} replace />} />
        <Route path="/login" element={token ? <Navigate to="/app" replace /> : <LoginPage onAuth={handleAuth} />} />
        <Route
          path="/register"
          element={token ? <Navigate to="/app" replace /> : <RegisterPage onAuth={handleAuth} />}
        />
        <Route
          path="/app"
          element={
            <ProtectedRoute token={token}>
              <TasksPage token={token} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route path="/offer" element={<OfferPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
