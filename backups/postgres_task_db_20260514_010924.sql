--
-- PostgreSQL database dump
--

\restrict 6Qxsz1JHOeGnRacWcOiYC3lRsm5rour0ITwbtiO0dFM421tkYGxfgJIEcfTGVJd

-- Dumped from database version 18.0
-- Dumped by pg_dump version 18.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: task_priority; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.task_priority AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH'
);


--
-- Name: task_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.task_status AS ENUM (
    'TODO',
    'IN_PROGRESS',
    'DONE'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: board_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_cards (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "position" integer NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    column_id integer NOT NULL
);


--
-- Name: board_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.board_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: board_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.board_cards_id_seq OWNED BY public.board_cards.id;


--
-- Name: board_columns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_columns (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    "position" integer NOT NULL,
    board_id integer NOT NULL
);


--
-- Name: board_columns_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.board_columns_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: board_columns_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.board_columns_id_seq OWNED BY public.board_columns.id;


--
-- Name: board_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.board_items (
    id integer NOT NULL,
    board_id integer NOT NULL,
    parent_id integer,
    type character varying(20) NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: board_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.board_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: board_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.board_items_id_seq OWNED BY public.board_items.id;


--
-- Name: boards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.boards (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    user_id integer NOT NULL
);


--
-- Name: boards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.boards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: boards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.boards_id_seq OWNED BY public.boards.id;


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id integer NOT NULL,
    user_id integer NOT NULL,
    name character varying(120) NOT NULL,
    is_default boolean NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: departments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.departments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.departments_id_seq OWNED BY public.departments.id;


--
-- Name: employee_departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_departments (
    user_id integer NOT NULL,
    employee_id integer NOT NULL,
    department_id integer NOT NULL,
    role character varying(20) DEFAULT 'member'::character varying NOT NULL
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id integer NOT NULL,
    email character varying(255) NOT NULL,
    full_name character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: employees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employees_id_seq OWNED BY public.employees.id;


--
-- Name: invite_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_tokens (
    id integer NOT NULL,
    inviter_user_id integer NOT NULL,
    email character varying(255) NOT NULL,
    full_name character varying(255) NOT NULL,
    token_hash character varying(128) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean NOT NULL
);


--
-- Name: invite_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invite_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invite_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invite_tokens_id_seq OWNED BY public.invite_tokens.id;


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_tokens (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash character varying(128) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean NOT NULL
);


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.password_reset_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.password_reset_tokens_id_seq OWNED BY public.password_reset_tokens.id;


--
-- Name: projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.projects (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(500),
    color character varying(24),
    is_favorite boolean NOT NULL,
    icon character varying(50),
    user_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    parent_id integer
);


--
-- Name: projects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.projects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: projects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.projects_id_seq OWNED BY public.projects.id;


--
-- Name: tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tags (
    id integer NOT NULL,
    name character varying(50) NOT NULL,
    color character varying(24),
    user_id integer NOT NULL
);


--
-- Name: tags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tags_id_seq OWNED BY public.tags.id;


--
-- Name: task_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_access (
    id integer NOT NULL,
    task_id integer NOT NULL,
    team_member_id integer NOT NULL
);


--
-- Name: task_access_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_access_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_access_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_access_id_seq OWNED BY public.task_access.id;


--
-- Name: task_assignees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_assignees (
    id integer NOT NULL,
    task_id integer NOT NULL,
    employee_id integer NOT NULL
);


--
-- Name: task_assignees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_assignees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_assignees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_assignees_id_seq OWNED BY public.task_assignees.id;


--
-- Name: task_color_presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_color_presets (
    id integer NOT NULL,
    name character varying(64) NOT NULL,
    color character varying(32) NOT NULL,
    user_id integer NOT NULL
);


--
-- Name: task_color_presets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_color_presets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_color_presets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_color_presets_id_seq OWNED BY public.task_color_presets.id;


--
-- Name: task_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_files (
    id integer NOT NULL,
    task_id integer NOT NULL,
    original_name character varying(255) NOT NULL,
    stored_name character varying(255) NOT NULL,
    content_type character varying(255) NOT NULL,
    size_bytes integer NOT NULL
);


--
-- Name: task_files_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_files_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_files_id_seq OWNED BY public.task_files.id;


--
-- Name: task_label_presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_label_presets (
    id integer NOT NULL,
    name character varying(64) NOT NULL,
    color character varying(32) NOT NULL,
    user_id integer NOT NULL
);


--
-- Name: task_label_presets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_label_presets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_label_presets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_label_presets_id_seq OWNED BY public.task_label_presets.id;


--
-- Name: task_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_members (
    id integer NOT NULL,
    task_id integer NOT NULL,
    user_id integer NOT NULL,
    added_by integer,
    created_at timestamp with time zone NOT NULL
);


--
-- Name: task_members_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_members_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_members_id_seq OWNED BY public.task_members.id;


--
-- Name: task_presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_presets (
    id integer NOT NULL,
    user_id integer NOT NULL,
    kind character varying(20) NOT NULL,
    name character varying(255) NOT NULL,
    color character varying(64)
);


--
-- Name: task_presets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_presets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_presets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_presets_id_seq OWNED BY public.task_presets.id;


--
-- Name: task_tag_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_tag_links (
    id integer NOT NULL,
    task_id integer NOT NULL,
    tag_id integer NOT NULL
);


--
-- Name: task_tag_links_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_tag_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_tag_links_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_tag_links_id_seq OWNED BY public.task_tag_links.id;


--
-- Name: task_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_tags (
    id integer NOT NULL,
    name character varying(64) NOT NULL,
    user_id integer NOT NULL
);


--
-- Name: task_tags_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.task_tags_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: task_tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.task_tags_id_seq OWNED BY public.task_tags.id;


--
-- Name: tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tasks (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    status public.task_status NOT NULL,
    priority public.task_priority NOT NULL,
    due_date timestamp with time zone,
    user_id integer NOT NULL,
    is_favorite boolean DEFAULT false NOT NULL,
    section character varying(50) DEFAULT 'tasks'::character varying NOT NULL,
    color character varying(32),
    labels json DEFAULT '[]'::json NOT NULL,
    assignee_employee_id integer,
    project_id integer,
    workflow_status character varying(32) DEFAULT 'not_started'::character varying NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    parent_task_id integer,
    is_unread boolean DEFAULT false NOT NULL
);


--
-- Name: tasks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tasks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tasks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tasks_id_seq OWNED BY public.tasks.id;


--
-- Name: team_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_members (
    id integer NOT NULL,
    owner_id integer NOT NULL,
    member_id integer NOT NULL,
    created_at timestamp with time zone NOT NULL
);


--
-- Name: team_members_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.team_members_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: team_members_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.team_members_id_seq OWNED BY public.team_members.id;


--
-- Name: tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tokens (
    id integer NOT NULL,
    type character varying(20) NOT NULL,
    user_id integer,
    inviter_user_id integer,
    email character varying(255),
    full_name character varying(255),
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tokens_id_seq OWNED BY public.tokens.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    email character varying(255) NOT NULL,
    hashed_password character varying(255) NOT NULL,
    full_name character varying(255) DEFAULT ''::character varying NOT NULL,
    marketing_consent boolean DEFAULT false NOT NULL,
    last_seen timestamp with time zone
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: board_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_cards ALTER COLUMN id SET DEFAULT nextval('public.board_cards_id_seq'::regclass);


--
-- Name: board_columns id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_columns ALTER COLUMN id SET DEFAULT nextval('public.board_columns_id_seq'::regclass);


--
-- Name: board_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_items ALTER COLUMN id SET DEFAULT nextval('public.board_items_id_seq'::regclass);


--
-- Name: boards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.boards ALTER COLUMN id SET DEFAULT nextval('public.boards_id_seq'::regclass);


--
-- Name: departments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments ALTER COLUMN id SET DEFAULT nextval('public.departments_id_seq'::regclass);


--
-- Name: employees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees ALTER COLUMN id SET DEFAULT nextval('public.employees_id_seq'::regclass);


--
-- Name: invite_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_tokens ALTER COLUMN id SET DEFAULT nextval('public.invite_tokens_id_seq'::regclass);


--
-- Name: password_reset_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN id SET DEFAULT nextval('public.password_reset_tokens_id_seq'::regclass);


--
-- Name: projects id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects ALTER COLUMN id SET DEFAULT nextval('public.projects_id_seq'::regclass);


--
-- Name: tags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags ALTER COLUMN id SET DEFAULT nextval('public.tags_id_seq'::regclass);


--
-- Name: task_access id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_access ALTER COLUMN id SET DEFAULT nextval('public.task_access_id_seq'::regclass);


--
-- Name: task_assignees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignees ALTER COLUMN id SET DEFAULT nextval('public.task_assignees_id_seq'::regclass);


--
-- Name: task_color_presets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_color_presets ALTER COLUMN id SET DEFAULT nextval('public.task_color_presets_id_seq'::regclass);


--
-- Name: task_files id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_files ALTER COLUMN id SET DEFAULT nextval('public.task_files_id_seq'::regclass);


--
-- Name: task_label_presets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_label_presets ALTER COLUMN id SET DEFAULT nextval('public.task_label_presets_id_seq'::regclass);


--
-- Name: task_members id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members ALTER COLUMN id SET DEFAULT nextval('public.task_members_id_seq'::regclass);


--
-- Name: task_presets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_presets ALTER COLUMN id SET DEFAULT nextval('public.task_presets_id_seq'::regclass);


--
-- Name: task_tag_links id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tag_links ALTER COLUMN id SET DEFAULT nextval('public.task_tag_links_id_seq'::regclass);


--
-- Name: task_tags id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tags ALTER COLUMN id SET DEFAULT nextval('public.task_tags_id_seq'::regclass);


--
-- Name: tasks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks ALTER COLUMN id SET DEFAULT nextval('public.tasks_id_seq'::regclass);


--
-- Name: team_members id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_members ALTER COLUMN id SET DEFAULT nextval('public.team_members_id_seq'::regclass);


--
-- Name: tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens ALTER COLUMN id SET DEFAULT nextval('public.tokens_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: board_cards; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.board_cards (id, title, description, "position", created_at, updated_at, column_id) FROM stdin;
2	vbvcvbn	vnbnvb	0	2026-05-08 11:31:44.057783+03	2026-05-13 19:52:11.81234+03	10
3	FFFDGD	\N	1	2026-05-12 00:54:18.482253+03	2026-05-13 22:21:55.704608+03	10
\.


--
-- Data for Name: board_columns; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.board_columns (id, title, "position", board_id) FROM stdin;
1	Неразобранное	0	1
2	Сделать	1	1
3	В работе	2	1
4	Готово	3	1
5	Неразобранное	0	2
6	Сделать	1	2
7	В работе	2	2
8	Готово	3	2
9	Неразобранное	0	3
10	Сделать	1	3
11	В работе	2	3
12	Готово	3	3
\.


--
-- Data for Name: board_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.board_items (id, board_id, parent_id, type, title, description, "position", created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: boards; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.boards (id, name, created_at, user_id) FROM stdin;
1	Board 1	2026-05-08 02:42:00.854+03	8
2	Как работают доски	2026-05-08 02:42:19.044208+03	1
3	MQ\\	2026-05-08 02:42:19.434802+03	1
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.departments (id, user_id, name, is_default, created_at) FROM stdin;
1	4	Без отдела	t	2026-05-08 00:36:22.351806+03
2	4	Продажи	f	2026-05-08 00:36:32.356938+03
3	1	Без отдела	t	2026-05-08 00:36:54.726195+03
6	1	рррр	f	2026-05-08 01:14:59.510112+03
7	5	Без отдела	t	2026-05-08 01:21:04.029619+03
8	6	Без отдела	t	2026-05-08 02:41:18.20748+03
9	7	Без отдела	t	2026-05-08 02:41:37.05487+03
10	8	Без отдела	t	2026-05-08 02:42:00.740829+03
11	9	Без отдела	t	2026-05-11 12:13:24.985787+03
12	10	Без отдела	t	2026-05-11 15:09:14.318894+03
\.


--
-- Data for Name: employee_departments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employee_departments (user_id, employee_id, department_id, role) FROM stdin;
1	2	6	owner
1	1	6	member
5	3	7	owner
5	4	7	member
1	3	3	member
1	4	3	member
1	6	3	member
6	7	8	owner
7	8	9	owner
8	9	10	owner
1	7	3	member
1	8	3	member
1	9	3	member
9	11	11	owner
1	11	3	member
10	12	12	owner
1	12	3	member
\.


--
-- Data for Name: employees; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employees (id, email, full_name, created_at) FROM stdin;
1	dfggdf@f.com	gfdg	2026-05-08 00:52:56.835544+03
2	pizzapoiskal@gmail.com	Александр	2026-05-08 01:09:20.307563+03
3	invite_check@example.com	Inviter	2026-05-08 01:21:04.035302+03
4	new_person@example.com	New Person	2026-05-08 01:21:04.111454+03
6	zuev.aleksandr.dstu@gmail.com	уаавы	2026-05-08 01:29:55.201321+03
7	test255984822@ex.com	Test User	2026-05-08 02:41:18.224715+03
8	test2026914028@ex.com	Test User	2026-05-08 02:41:37.069649+03
9	test306118101@ex.com	Test User	2026-05-08 02:42:00.754896+03
11	color237626260@ex.com	Color User	2026-05-11 12:13:24.997223+03
12	projtest_f713e36d@mail.com	Proj Test	2026-05-11 15:09:14.332609+03
\.


--
-- Data for Name: invite_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.invite_tokens (id, inviter_user_id, email, full_name, token_hash, expires_at, used_at, created_at, is_active) FROM stdin;
1	5	new_person@example.com	New Person	12306fe0210acd699cc7015897a415b4fac7fc572ad4f7fc2461c96e2e258cc5	2026-05-08 13:21:04.131851+03	\N	2026-05-08 01:21:04.131392+03	t
2	1	zuev.aleksandr.dstu@gmail.com	dcd	63c1d89e4c0edbde281c06990cfd228377722a12d519476619aa0b53f9b5ec54	2026-05-08 13:26:22.340444+03	\N	2026-05-08 01:26:22.339239+03	f
3	1	zuev.aleksandr.dstu@gmail.com	dcd	7d314cfe59ca2a9d781e3db251e249a0496f10a4432b70822b5c58c7bffbe032	2026-05-08 13:26:26.708465+03	\N	2026-05-08 01:26:26.705871+03	f
4	1	zuev.aleksandr.dstu@gmail.com	dcd	76f5cb7fa9ed24bd036473bc14cc4688e4ea4d570dd6a6303cca64b99412f031	2026-05-08 13:26:30.76392+03	\N	2026-05-08 01:26:30.760769+03	f
5	1	zuev.aleksandr.dstu@gmail.com	dcd	d6d09ee34606e3b795d58e1f3d828907b91e8cc3bba78828655f60ca71f25ffd	2026-05-08 13:26:30.786216+03	\N	2026-05-08 01:26:30.781189+03	f
6	1	zuev.aleksandr.dstu@gmail.com	уаавы	25d7cc09706abc55ca3b65b3c8f1fa9db73936d7f7a467bb902f4951aa652d72	2026-05-08 13:29:55.369522+03	\N	2026-05-08 01:29:55.366513+03	t
7	1	dengamor61@gmail.com	TITAN	30ac9a53b2c69549aadd4b037fd8970d2336bb4fea2dd10a8b12d4ea65fd68f5	2026-05-08 23:29:47.248656+03	\N	2026-05-08 11:29:47.246245+03	t
\.


--
-- Data for Name: password_reset_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.password_reset_tokens (id, user_id, token_hash, expires_at, used_at, created_at, is_active) FROM stdin;
1	1	f414e3854f3b83c2092ae5f3eb4258b5d64b6953748c7321ec50cabe3c5aef29	2026-05-07 12:33:11.941591+03	2026-05-07 00:34:25.20032+03	2026-05-07 00:33:11.940464+03	f
2	1	9ff573682e5ace418ebf7763f3b00013eb1d610443f893d2c5b84959de2ec9a7	2026-05-08 06:32:01.778402+03	\N	2026-05-07 18:32:01.77714+03	f
3	1	9df69848188bca149ee1307983ef031a3140b76927b79f1edaea30dcecfd3b56	2026-05-08 09:57:50.211245+03	\N	2026-05-07 21:57:50.209372+03	f
4	1	f32093de82a9c2ee7f6ff8e8d043b33336d7bffbc7b62515ff99f711a4ceb120	2026-05-08 10:00:38.419068+03	\N	2026-05-07 22:00:38.40739+03	t
\.


--
-- Data for Name: projects; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.projects (id, name, description, color, is_favorite, icon, user_id, created_at, parent_id) FROM stdin;
1	Здоровье	\N	\N	f	\N	10	2026-05-11 15:09:14.365587+03	\N
2	праппрпроьдлоооооо	\N	\N	f	\N	1	2026-05-11 15:12:31.835805+03	\N
5	ололрол	\N	\N	f	\N	1	2026-05-13 22:35:10.378034+03	\N
\.


--
-- Data for Name: tags; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tags (id, name, color, user_id) FROM stdin;
\.


--
-- Data for Name: task_access; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_access (id, task_id, team_member_id) FROM stdin;
\.


--
-- Data for Name: task_assignees; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_assignees (id, task_id, employee_id) FROM stdin;
6	25	3
7	33	2
\.


--
-- Data for Name: task_color_presets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_color_presets (id, name, color, user_id) FROM stdin;
1	ffff	gray	1
2	rffrer	purple	1
\.


--
-- Data for Name: task_files; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_files (id, task_id, original_name, stored_name, content_type, size_bytes) FROM stdin;
2	26	photo_2026-05-11_20-06-25.jpg	2db0c70672854726aef5a586f58be415.gz	image/jpeg	244888
\.


--
-- Data for Name: task_label_presets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_label_presets (id, name, color, user_id) FROM stdin;
1	ggg	purple	1
\.


--
-- Data for Name: task_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_members (id, task_id, user_id, added_by, created_at) FROM stdin;
\.


--
-- Data for Name: task_presets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_presets (id, user_id, kind, name, color) FROM stdin;
\.


--
-- Data for Name: task_tag_links; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_tag_links (id, task_id, tag_id) FROM stdin;
2	16	2
\.


--
-- Data for Name: task_tags; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_tags (id, name, user_id) FROM stdin;
1	bug	1
2	ui	9
\.


--
-- Data for Name: tasks; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tasks (id, title, description, status, priority, due_date, user_id, is_favorite, section, color, labels, assignee_employee_id, project_id, workflow_status, sort_order, parent_task_id, is_unread) FROM stdin;
26	варварр	\N	TODO	MEDIUM	2026-05-13 23:59:00+03	1	f	tasks	\N	[]	\N	\N	not_started	210	\N	f
25	тлиио	\N	TODO	MEDIUM	2026-05-14 00:00:00+03	1	f	tasks	\N	[]	3	\N	not_started	200	\N	f
11	енекркер	\N	IN_PROGRESS	MEDIUM	\N	1	f	tasks	\N	[]	\N	\N	not_started	90	\N	f
8	выак	екуеукеу	TODO	MEDIUM	\N	1	f	tasks	#ff6f3c	[]	\N	\N	not_started	120	\N	f
16	Color task	D	TODO	MEDIUM	\N	9	t	inbox	purple	[]	\N	\N	not_started	10	\N	f
33	Привет	Как дела?	TODO	MEDIUM	\N	1	t	inbox	\N	[]	2	\N	not_started	220	\N	f
\.


--
-- Data for Name: team_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.team_members (id, owner_id, member_id, created_at) FROM stdin;
\.


--
-- Data for Name: tokens; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tokens (id, type, user_id, inviter_user_id, email, full_name, token_hash, expires_at, is_active, used_at, created_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, email, hashed_password, full_name, marketing_consent, last_seen) FROM stdin;
2	pizzapoiskl@gmail.com	39d2866dc0996196ac9ea1adcd21b91d$df22613e98e31c829e9798635cc4903b70d9b35d9d47cce89cb9fd0d9a4b24f0	Тест	f	\N
1	pizzapoiskal@gmail.com	2b5104135956fbefd80964f457b1148a$7cc5c80867218360b0c04e5a543271074ad69a246fe4ff50b1773aea5106076d	Александр	t	\N
4	test_dept@example.com	5a1d29cd54eb9d2935764038b061c0ad$8b482d4e021d3254e275a8a0ce40ef9e0d3e7b2fdbd49d56e0a9755a9489f9e1	Test User	f	\N
5	invite_check@example.com	0c0663a74098326015929c6b1de1600b$06b92fb42e900833c3fb075281c10e7cfddadd4482771f5be4ff20da18360eb1	Inviter	f	\N
6	test255984822@ex.com	485e717c25803b051607bcb0506396b9$d3a718a94a1534e1c114c391c380e801c5571dc367be2089bb15708abb588f45	Test User	f	\N
7	test2026914028@ex.com	07516a69693b2577bcb1525f50fa4dda$e5cd74ba7cc4227955ddca2e132ebe734c11b098bd1ffec276edea6cddbba8d9	Test User	f	\N
8	test306118101@ex.com	4d36b0da9c4867d3bdd42948ac6ec3a3$ddf4578cf23df67c14e2caa1606641085b86d88abcbaa69a4fea2795bd9c9c6d	Test User	f	\N
9	color237626260@ex.com	82768b9633702bcd5a4a06ec6bb1d0d8$9a2876ca340933cbae6641b6cc1efc99c725c5101b26c5bc1824329ed557e925	Color User	f	\N
10	projtest_f713e36d@mail.com	d8151a7e3aa5f80555c69d925b6a2e9d$dff8e5b656e0ed67151fbaa775a7b79d732c7cd923726888fba39837c839d594	Proj Test	t	\N
\.


--
-- Name: board_cards_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.board_cards_id_seq', 4, true);


--
-- Name: board_columns_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.board_columns_id_seq', 12, true);


--
-- Name: board_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.board_items_id_seq', 1, false);


--
-- Name: boards_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.boards_id_seq', 3, true);


--
-- Name: departments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.departments_id_seq', 12, true);


--
-- Name: employees_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.employees_id_seq', 12, true);


--
-- Name: invite_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.invite_tokens_id_seq', 7, true);


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.password_reset_tokens_id_seq', 4, true);


--
-- Name: projects_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.projects_id_seq', 5, true);


--
-- Name: tags_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tags_id_seq', 1, false);


--
-- Name: task_access_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_access_id_seq', 1, false);


--
-- Name: task_assignees_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_assignees_id_seq', 7, true);


--
-- Name: task_color_presets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_color_presets_id_seq', 2, true);


--
-- Name: task_files_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_files_id_seq', 3, true);


--
-- Name: task_label_presets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_label_presets_id_seq', 1, true);


--
-- Name: task_members_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_members_id_seq', 1, false);


--
-- Name: task_presets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_presets_id_seq', 1, false);


--
-- Name: task_tag_links_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_tag_links_id_seq', 2, true);


--
-- Name: task_tags_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.task_tags_id_seq', 2, true);


--
-- Name: tasks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tasks_id_seq', 33, true);


--
-- Name: team_members_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.team_members_id_seq', 1, false);


--
-- Name: tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tokens_id_seq', 1, false);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 10, true);


--
-- Name: board_items board_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_items
    ADD CONSTRAINT board_items_pkey PRIMARY KEY (id);


--
-- Name: board_cards pk_board_cards; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_cards
    ADD CONSTRAINT pk_board_cards PRIMARY KEY (id);


--
-- Name: board_columns pk_board_columns; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_columns
    ADD CONSTRAINT pk_board_columns PRIMARY KEY (id);


--
-- Name: boards pk_boards; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.boards
    ADD CONSTRAINT pk_boards PRIMARY KEY (id);


--
-- Name: departments pk_departments; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT pk_departments PRIMARY KEY (id);


--
-- Name: employee_departments pk_employee_departments; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_departments
    ADD CONSTRAINT pk_employee_departments PRIMARY KEY (user_id, employee_id);


--
-- Name: employees pk_employees; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT pk_employees PRIMARY KEY (id);


--
-- Name: invite_tokens pk_invite_tokens; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_tokens
    ADD CONSTRAINT pk_invite_tokens PRIMARY KEY (id);


--
-- Name: password_reset_tokens pk_password_reset_tokens; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT pk_password_reset_tokens PRIMARY KEY (id);


--
-- Name: projects pk_projects; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT pk_projects PRIMARY KEY (id);


--
-- Name: tags pk_tags; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT pk_tags PRIMARY KEY (id);


--
-- Name: task_access pk_task_access; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_access
    ADD CONSTRAINT pk_task_access PRIMARY KEY (id);


--
-- Name: task_assignees pk_task_assignees; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignees
    ADD CONSTRAINT pk_task_assignees PRIMARY KEY (id);


--
-- Name: task_color_presets pk_task_color_presets; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_color_presets
    ADD CONSTRAINT pk_task_color_presets PRIMARY KEY (id);


--
-- Name: task_files pk_task_files; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_files
    ADD CONSTRAINT pk_task_files PRIMARY KEY (id);


--
-- Name: task_label_presets pk_task_label_presets; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_label_presets
    ADD CONSTRAINT pk_task_label_presets PRIMARY KEY (id);


--
-- Name: task_members pk_task_members; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members
    ADD CONSTRAINT pk_task_members PRIMARY KEY (id);


--
-- Name: task_tag_links pk_task_tag_links; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tag_links
    ADD CONSTRAINT pk_task_tag_links PRIMARY KEY (id);


--
-- Name: task_tags pk_task_tags; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tags
    ADD CONSTRAINT pk_task_tags PRIMARY KEY (id);


--
-- Name: tasks pk_tasks; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT pk_tasks PRIMARY KEY (id);


--
-- Name: team_members pk_team_members; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT pk_team_members PRIMARY KEY (id);


--
-- Name: users pk_users; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT pk_users PRIMARY KEY (id);


--
-- Name: task_presets task_presets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_presets
    ADD CONSTRAINT task_presets_pkey PRIMARY KEY (id);


--
-- Name: tokens tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens
    ADD CONSTRAINT tokens_pkey PRIMARY KEY (id);


--
-- Name: tokens tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens
    ADD CONSTRAINT tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: departments uq_departments_user_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT uq_departments_user_id UNIQUE (user_id, name);


--
-- Name: task_access uq_task_access_task_id_team_member_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_access
    ADD CONSTRAINT uq_task_access_task_id_team_member_id UNIQUE (task_id, team_member_id);


--
-- Name: task_assignees uq_task_assignees_task_id_employee_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignees
    ADD CONSTRAINT uq_task_assignees_task_id_employee_id UNIQUE (task_id, employee_id);


--
-- Name: task_color_presets uq_task_color_presets_user_id_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_color_presets
    ADD CONSTRAINT uq_task_color_presets_user_id_name UNIQUE (user_id, name);


--
-- Name: task_files uq_task_files_stored_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_files
    ADD CONSTRAINT uq_task_files_stored_name UNIQUE (stored_name);


--
-- Name: task_label_presets uq_task_label_presets_user_id_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_label_presets
    ADD CONSTRAINT uq_task_label_presets_user_id_name UNIQUE (user_id, name);


--
-- Name: task_members uq_task_members_task_user; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members
    ADD CONSTRAINT uq_task_members_task_user UNIQUE (task_id, user_id);


--
-- Name: task_tag_links uq_task_tag_links_task_id_tag_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tag_links
    ADD CONSTRAINT uq_task_tag_links_task_id_tag_id UNIQUE (task_id, tag_id);


--
-- Name: task_tags uq_task_tags_user_id_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tags
    ADD CONSTRAINT uq_task_tags_user_id_name UNIQUE (user_id, name);


--
-- Name: team_members uq_team_members_owner_member; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT uq_team_members_owner_member UNIQUE (owner_id, member_id);


--
-- Name: ix_board_cards_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_board_cards_id ON public.board_cards USING btree (id);


--
-- Name: ix_board_columns_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_board_columns_id ON public.board_columns USING btree (id);


--
-- Name: ix_boards_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_boards_id ON public.boards USING btree (id);


--
-- Name: ix_departments_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_departments_id ON public.departments USING btree (id);


--
-- Name: ix_departments_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_departments_user_id ON public.departments USING btree (user_id);


--
-- Name: ix_employee_departments_department_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_employee_departments_department_id ON public.employee_departments USING btree (department_id);


--
-- Name: ix_employee_departments_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_employee_departments_employee_id ON public.employee_departments USING btree (employee_id);


--
-- Name: ix_employee_departments_user_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_employee_departments_user_department ON public.employee_departments USING btree (user_id, department_id);


--
-- Name: ix_employee_departments_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_employee_departments_user_id ON public.employee_departments USING btree (user_id);


--
-- Name: ix_employees_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ix_employees_email ON public.employees USING btree (email);


--
-- Name: ix_employees_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_employees_id ON public.employees USING btree (id);


--
-- Name: ix_invite_tokens_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_invite_tokens_email ON public.invite_tokens USING btree (email);


--
-- Name: ix_invite_tokens_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_invite_tokens_id ON public.invite_tokens USING btree (id);


--
-- Name: ix_invite_tokens_inviter_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_invite_tokens_inviter_user_id ON public.invite_tokens USING btree (inviter_user_id);


--
-- Name: ix_invite_tokens_token_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ix_invite_tokens_token_hash ON public.invite_tokens USING btree (token_hash);


--
-- Name: ix_password_reset_tokens_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_password_reset_tokens_id ON public.password_reset_tokens USING btree (id);


--
-- Name: ix_password_reset_tokens_token_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ix_password_reset_tokens_token_hash ON public.password_reset_tokens USING btree (token_hash);


--
-- Name: ix_password_reset_tokens_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_password_reset_tokens_user_id ON public.password_reset_tokens USING btree (user_id);


--
-- Name: ix_projects_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_projects_id ON public.projects USING btree (id);


--
-- Name: ix_tags_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tags_id ON public.tags USING btree (id);


--
-- Name: ix_task_access_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_access_id ON public.task_access USING btree (id);


--
-- Name: ix_task_access_task_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_access_task_id ON public.task_access USING btree (task_id);


--
-- Name: ix_task_access_team_member_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_access_team_member_id ON public.task_access USING btree (team_member_id);


--
-- Name: ix_task_assignees_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_assignees_id ON public.task_assignees USING btree (id);


--
-- Name: ix_task_color_presets_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_color_presets_id ON public.task_color_presets USING btree (id);


--
-- Name: ix_task_files_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_files_id ON public.task_files USING btree (id);


--
-- Name: ix_task_files_task_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_files_task_id ON public.task_files USING btree (task_id);


--
-- Name: ix_task_label_presets_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_label_presets_id ON public.task_label_presets USING btree (id);


--
-- Name: ix_task_members_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_members_id ON public.task_members USING btree (id);


--
-- Name: ix_task_tag_links_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_tag_links_id ON public.task_tag_links USING btree (id);


--
-- Name: ix_task_tag_links_tag_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_tag_links_tag_id ON public.task_tag_links USING btree (tag_id);


--
-- Name: ix_task_tag_links_task_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_tag_links_task_id ON public.task_tag_links USING btree (task_id);


--
-- Name: ix_task_tags_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_task_tags_id ON public.task_tags USING btree (id);


--
-- Name: ix_tasks_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_tasks_id ON public.tasks USING btree (id);


--
-- Name: ix_team_members_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_team_members_id ON public.team_members USING btree (id);


--
-- Name: ix_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ix_users_email ON public.users USING btree (email);


--
-- Name: ix_users_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_users_id ON public.users USING btree (id);


--
-- Name: board_items board_items_board_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_items
    ADD CONSTRAINT board_items_board_id_fkey FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: board_items board_items_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_items
    ADD CONSTRAINT board_items_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.board_items(id) ON DELETE CASCADE;


--
-- Name: board_cards fk_board_cards_column_id_board_columns; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_cards
    ADD CONSTRAINT fk_board_cards_column_id_board_columns FOREIGN KEY (column_id) REFERENCES public.board_columns(id) ON DELETE CASCADE;


--
-- Name: board_columns fk_board_columns_board_id_boards; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.board_columns
    ADD CONSTRAINT fk_board_columns_board_id_boards FOREIGN KEY (board_id) REFERENCES public.boards(id) ON DELETE CASCADE;


--
-- Name: boards fk_boards_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.boards
    ADD CONSTRAINT fk_boards_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: departments fk_departments_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT fk_departments_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: employee_departments fk_employee_departments_department_id_departments; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_departments
    ADD CONSTRAINT fk_employee_departments_department_id_departments FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;


--
-- Name: employee_departments fk_employee_departments_employee_id_employees; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_departments
    ADD CONSTRAINT fk_employee_departments_employee_id_employees FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_departments fk_employee_departments_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_departments
    ADD CONSTRAINT fk_employee_departments_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: invite_tokens fk_invite_tokens_inviter_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_tokens
    ADD CONSTRAINT fk_invite_tokens_inviter_user_id_users FOREIGN KEY (inviter_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: password_reset_tokens fk_password_reset_tokens_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT fk_password_reset_tokens_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: projects fk_projects_parent_id_projects; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT fk_projects_parent_id_projects FOREIGN KEY (parent_id) REFERENCES public.projects(id) ON DELETE CASCADE;


--
-- Name: projects fk_projects_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT fk_projects_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tags fk_tags_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT fk_tags_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: task_access fk_task_access_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_access
    ADD CONSTRAINT fk_task_access_task_id_tasks FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: task_access fk_task_access_team_member_id_team_members; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_access
    ADD CONSTRAINT fk_task_access_team_member_id_team_members FOREIGN KEY (team_member_id) REFERENCES public.team_members(id) ON DELETE CASCADE;


--
-- Name: task_assignees fk_task_assignees_employee_id_employees; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignees
    ADD CONSTRAINT fk_task_assignees_employee_id_employees FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: task_assignees fk_task_assignees_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_assignees
    ADD CONSTRAINT fk_task_assignees_task_id_tasks FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: task_color_presets fk_task_color_presets_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_color_presets
    ADD CONSTRAINT fk_task_color_presets_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: task_files fk_task_files_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_files
    ADD CONSTRAINT fk_task_files_task_id_tasks FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: task_label_presets fk_task_label_presets_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_label_presets
    ADD CONSTRAINT fk_task_label_presets_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: task_members fk_task_members_added_by_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members
    ADD CONSTRAINT fk_task_members_added_by_users FOREIGN KEY (added_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: task_members fk_task_members_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members
    ADD CONSTRAINT fk_task_members_task_id_tasks FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: task_members fk_task_members_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_members
    ADD CONSTRAINT fk_task_members_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: task_tag_links fk_task_tag_links_tag_id_task_tags; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tag_links
    ADD CONSTRAINT fk_task_tag_links_tag_id_task_tags FOREIGN KEY (tag_id) REFERENCES public.task_tags(id) ON DELETE CASCADE;


--
-- Name: task_tag_links fk_task_tag_links_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tag_links
    ADD CONSTRAINT fk_task_tag_links_task_id_tasks FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: task_tags fk_task_tags_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_tags
    ADD CONSTRAINT fk_task_tags_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tasks fk_tasks_parent_task_id_tasks; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT fk_tasks_parent_task_id_tasks FOREIGN KEY (parent_task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: tasks fk_tasks_project_id_projects; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT fk_tasks_project_id_projects FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;


--
-- Name: tasks fk_tasks_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT fk_tasks_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: team_members fk_team_members_member_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT fk_team_members_member_id_users FOREIGN KEY (member_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: team_members fk_team_members_owner_id_users; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT fk_team_members_owner_id_users FOREIGN KEY (owner_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: task_presets task_presets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_presets
    ADD CONSTRAINT task_presets_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tokens tokens_inviter_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens
    ADD CONSTRAINT tokens_inviter_user_id_fkey FOREIGN KEY (inviter_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tokens tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens
    ADD CONSTRAINT tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict 6Qxsz1JHOeGnRacWcOiYC3lRsm5rour0ITwbtiO0dFM421tkYGxfgJIEcfTGVJd

