import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import "./styles.css";
import mailruLogo from "./assets/mailru.svg";
import yandexLogo from "./assets/yandex.svg";
import vkLogo from "./assets/vk.svg";

const STORAGE_KEY = "tms_token";

const initialTaskForm = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  due_date: "",
};

const kanbanStatuses = ["todo", "in_progress", "done"];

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
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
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

function formatTodayLabel() {
  const weekday = new Date().toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", "");
  return `Сегодня, ${weekday}`;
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
    throw new Error(formatApiError(payload.detail) || `HTTP ${response.status}`);
  }
  return payload;
}

async function authRequest(path, token, options = {}) {
  if (!token) throw new Error("Нужна авторизация");
  return request(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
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
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [passwordError, setPasswordError] = useState("");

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
      const data = await request("/auth/register", {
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
  const [tasks, setTasks] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [form, setForm] = useState(initialTaskForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState("list");
  const [dragTaskId, setDragTaskId] = useState(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalDescription, setModalDescription] = useState("");
  const [timeRailWidth, setTimeRailWidth] = useState(300);
  const [isTimeRailOpen, setIsTimeRailOpen] = useState(true);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(300);
  const [isResizingTimeRail, setIsResizingTimeRail] = useState(false);
  const [nowLineTop, setNowLineTop] = useState(0);
  const timeRailRef = useRef(null);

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

  function updateFormField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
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
    if (!title) return;
    try {
      await authRequest("/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          title,
          description: null,
          status: "todo",
          priority: "medium",
          due_date: null,
        }),
      });
      setQuickTitle("");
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
      await authRequest("/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          title,
          description: modalDescription.trim() || null,
          status: "todo",
          priority: "medium",
          due_date: null,
        }),
      });
      setModalTitle("");
      setModalDescription("");
      setShowCreateModal(false);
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

  return (
    <main
      className={`workspace ${isTimeRailOpen ? "" : "workspace-time-collapsed"}`}
      style={{ gridTemplateColumns: `56px ${isNavOpen ? 320 : 0}px minmax(360px, 1fr) ${isTimeRailOpen ? timeRailWidth : 0}px` }}
    >
      <aside className="left-rail">
        <button className="rail-btn" aria-label="Добавить" onClick={() => setShowCreateModal(true)}>
          <svg className="rail-plus-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" className="rail-plus-bg" />
            <path d="M12 8v8M8 12h8" className="rail-plus-mark" fill="none" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button className="rail-btn rail-btn-active" aria-label="Задачи">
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
        <button className="rail-btn" aria-label="Календарь">
          <svg className="rail-calendar-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button className="rail-btn" aria-label="Разделы">
          <svg className="rail-columns-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" />
            <rect x="7.5" y="7.5" width="3" height="9" rx="0.8" fill="#f3ecdf" />
            <rect x="13.5" y="7.5" width="3" height="6.2" rx="0.8" fill="#f3ecdf" />
          </svg>
        </button>
        <button className="rail-btn" aria-label="Профиль">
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
        <button className="rail-btn rail-avatar" aria-label="Поиск">
          <svg className="rail-search-icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
            <circle cx="11" cy="11" r="5.7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </aside>

      <aside className={`side-nav ${isNavOpen ? "side-nav-open" : ""}`}>
          <div className="side-nav-head">
            <button className="side-nav-arrow" type="button" aria-label="Назад">‹</button>
            <h3>Май 2026</h3>
            <button className="side-nav-arrow" type="button" aria-label="Вперед">›</button>
          </div>

          <div className="side-nav-calendar">
            <span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span>
          </div>
          <div className="side-nav-days">
            <button type="button" className="side-day muted">27</button>
            <button type="button" className="side-day muted">28</button>
            <button type="button" className="side-day">29</button>
            <button type="button" className="side-day muted">30</button>
            <button type="button" className="side-day">1</button>
            <button type="button" className="side-day weekend">2</button>
            <button type="button" className="side-day weekend">3</button>
            <button type="button" className="side-day">4</button>
            <button type="button" className="side-day">5</button>
            <button type="button" className="side-day">6</button>
            <button type="button" className="side-day side-day-active">7</button>
            <button type="button" className="side-day">8</button>
            <button type="button" className="side-day weekend">9</button>
            <button type="button" className="side-day weekend">10</button>
            <button type="button" className="side-day">11</button>
            <button type="button" className="side-day">12</button>
            <button type="button" className="side-day">13</button>
            <button type="button" className="side-day">14</button>
            <button type="button" className="side-day">15</button>
            <button type="button" className="side-day weekend">16</button>
            <button type="button" className="side-day weekend">17</button>
            <button type="button" className="side-day">18</button>
            <button type="button" className="side-day">19</button>
            <button type="button" className="side-day">20</button>
            <button type="button" className="side-day">21</button>
            <button type="button" className="side-day">22</button>
            <button type="button" className="side-day weekend">23</button>
            <button type="button" className="side-day weekend">24</button>
            <button type="button" className="side-day">25</button>
            <button type="button" className="side-day">26</button>
            <button type="button" className="side-day">27</button>
            <button type="button" className="side-day">28</button>
            <button type="button" className="side-day">29</button>
            <button type="button" className="side-day weekend">30</button>
            <button type="button" className="side-day weekend">31</button>
          </div>

          <div className="side-nav-links">
            <button type="button" className="side-link side-link-active">Сегодня</button>
            <button type="button" className="side-link">Входящие</button>
            <button type="button" className="side-link">Просрочено</button>
            <button type="button" className="side-link">Метки и цвета</button>
          </div>

          <div className="side-nav-section">
            <div className="side-nav-section-head">
              <span>Избранные проекты</span>
              <button type="button" aria-label="Добавить">＋</button>
            </div>
          </div>

          <div className="side-nav-section">
            <div className="side-nav-section-head">
              <span>Мои проекты</span>
              <button type="button" aria-label="Добавить">＋</button>
            </div>
          </div>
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
            <h1>{formatTodayLabel()}</h1>
          </div>
          <div className="board-tools">
            <button className="tool-btn tool-icon-btn" type="button" aria-label="Фильтр" title="Фильтр">
              <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path d="M4 6h16l-6.5 7.2V19l-3 1v-6.8Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </button>
            <button className="tool-btn tool-icon-btn" type="button" aria-label="Сортировка" title="Сортировка">
              <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <path d="M8 4v14m0 0-3-3m3 3 3-3M16 20V6m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button className="tool-btn tool-icon-btn" type="button" aria-label="Еще" title="Еще">
              <svg className="tool-icon-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                <circle cx="6" cy="12" r="1.8" fill="currentColor" />
                <circle cx="12" cy="12" r="1.8" fill="currentColor" />
                <circle cx="18" cy="12" r="1.8" fill="currentColor" />
              </svg>
            </button>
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
          </div>
        </header>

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
              <button type="button" className="quick-action-btn" aria-label="Исполнитель" title="Исполнитель">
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
              <button type="button" className="quick-action-btn quick-action-btn-active" aria-label="Дата" title="Дата">
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              <button type="button" className="quick-action-btn" aria-label="Повтор" title="Повтор">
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
              <button type="button" className="quick-action-btn" aria-label="Проект" title="Проект">
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M4 8h6l2 2h8v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" className="quick-action-btn" aria-label="Метки" title="Метки">
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M20 13l-7 7-9-9V4h7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
                </svg>
              </button>
              <button type="button" className="quick-action-btn" aria-label="Цвет" title="Цвет">
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M12 4c3.5 4.1 5.2 6.8 5.2 9a5.2 5.2 0 1 1-10.4 0c0-2.2 1.7-4.9 5.2-9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="submit" className="quick-action-btn" aria-label="Файлы" title="Файлы">
                <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                  <path d="M8.5 12.5 14 7a3 3 0 1 1 4.2 4.2l-8 8a5 5 0 0 1-7.1-7.1l8-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          )}
        </form>

        {error && <p className="error auth-error">{error}</p>}

        {!tasks.length ? (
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
        )}
      </section>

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
        {timeSlots.map((slot) => {
          const isHour = slot.endsWith(":00");
          return (
            <div key={slot} className={`time-grid-row ${isHour ? "hour-row" : "half-row"}`}>
              <div className="time-label">{isHour ? slot : ""}</div>
              <div className="time-cell" />
            </div>
          );
        })}
      </aside>

      {showCreateModal && (
        <div className="task-modal-overlay" onClick={() => setShowCreateModal(false)}>
          <section className="task-modal" onClick={(event) => event.stopPropagation()}>
            <header className="task-modal-head">
              <p>Новая задача</p>
              <button type="button" className="task-modal-close" onClick={() => setShowCreateModal(false)}>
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
                  <button type="button" className="task-modal-file-add">＋ Добавить файл</button>
                </div>
              </div>

              <aside className="task-modal-side">
                <button type="button" className="task-modal-side-btn quick-action-btn" aria-label="Исполнитель" title="Исполнитель">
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
                <button type="button" className="task-modal-side-btn quick-action-btn quick-action-btn-active" aria-label="Дата" title="Дата">
                  <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <rect x="4" y="6.5" width="16" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M4 10h16" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M8 4v4M16 4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                <button type="button" className="task-modal-side-btn quick-action-btn" aria-label="Проект" title="Проект">
                  <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M4 8h6l2 2h8v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </button>
                <button type="button" className="task-modal-side-btn quick-action-btn" aria-label="Метки" title="Метки">
                  <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M20 13l-7 7-9-9V4h7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
                  </svg>
                </button>
                <button type="button" className="task-modal-side-btn quick-action-btn" aria-label="Цвет" title="Цвет">
                  <svg className="quick-action-svg" viewBox="0 0 24 24" role="img" aria-hidden="true">
                    <path d="M12 4c3.5 4.1 5.2 6.8 5.2 9a5.2 5.2 0 1 1-10.4 0c0-2.2 1.7-4.9 5.2-9Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </button>

                <div className="task-modal-actions">
                  <button type="button" className="task-modal-btn task-modal-cancel" onClick={() => setShowCreateModal(false)}>
                    ✕
                  </button>
                  <button type="button" className="task-modal-btn task-modal-submit" onClick={createTaskFromModal} disabled={!modalTitle.trim()}>
                    ✓
                  </button>
                </div>
              </aside>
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
