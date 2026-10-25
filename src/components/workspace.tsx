"use client";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  SlidersHorizontal,
  FileBarChart,
  LogOut,
  Search,
  ChevronDown,
  ArrowUpRight,
  Plus,
  ArrowRight,
  Download,
  Printer,
  Menu,
  X,
  ShieldCheck,
  AlertTriangle,
  Check,
  Clock,
  UserRound,
  Link2,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Button } from "./ui/button";
import { BrandLogo } from "./brand-logo";
import type { Overview } from "@/services/data";
type Role = "ADMIN" | "LECTURER" | "STUDENT";
type Account = {
  id: string;
  username: string;
  role: Role;
  mustChangePassword: boolean;
  student: { fullName: string; matricNumber: string; level: string } | null;
  lecturer: { fullName: string; staffId: string } | null;
};
type Field = {
  name: string;
  label: string;
  type?: string;
  options?: { value: string; label: string }[];
  value?: string | number;
  required?: boolean;
};
const navigation = {
  ADMIN: [
    ["dashboard", "Overview", LayoutDashboard],
    ["students", "Students", Users],
    ["lecturers", "Lecturers", GraduationCap],
    ["courses", "Courses", BookOpen],
    ["assignments", "Course assignments", Link2],
    ["academic-sessions", "Academic sessions", CalendarDays],
    ["enrollments", "Enrollments", UserPlus],
    ["attendance", "Attendance records", ClipboardCheck],
    ["threshold", "Attendance threshold", SlidersHorizontal],
    ["reports", "Reports", FileBarChart],
  ],
  LECTURER: [
    ["dashboard", "Overview", LayoutDashboard],
    ["courses", "My courses", BookOpen],
    ["record", "Record attendance", ClipboardCheck],
    ["attendance", "Attendance history", Clock],
    ["reports", "Course reports", FileBarChart],
  ],
  STUDENT: [
    ["dashboard", "Overview", LayoutDashboard],
    ["courses", "Registered courses", BookOpen],
    ["attendance", "My attendance", ClipboardCheck],
    ["history", "Attendance history", Clock],
    ["notices", "Notices", AlertTriangle],
  ],
} as const;
const sectionTitles: Record<string, string> = {
  dashboard: "Department overview",
  students: "Student directory",
  lecturers: "Lecturer directory",
  courses: "Course catalogue",
  assignments: "Course assignments",
  "academic-sessions": "Academic sessions",
  enrollments: "Course enrollments",
  attendance: "Attendance records",
  record: "Record attendance",
  threshold: "Attendance threshold",
  reports: "Attendance reports",
  profile: "Account settings",
  history: "Attendance history",
  notices: "Academic notices",
};
const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`badge ${value === "Below Threshold" || value === "ABSENT" || value === "CANCELLED" ? "red" : value === "Warning" || value === "DRAFT" ? "amber" : value === "Not Available" ? "neutral" : "green"}`}
    >
      <span />
      {value}
    </span>
  );
}
function Stat({
  title,
  value,
  caption,
  icon,
}: {
  title: string;
  value: string | number;
  caption: string;
  icon: ReactNode;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{caption}</small>
    </div>
  );
}
function Table({
  headers,
  rows,
  empty = "No records found. Adjust your search or add a record.",
}: {
  headers: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [rows.length]);
  const pages = Math.max(1, Math.ceil(rows.length / 10)),
    current = Math.min(page, pages);
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                className={
                  i < (current - 1) * 10 || i >= current * 10
                    ? "print-only-row"
                    : ""
                }
                key={i}
              >
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty">
            <ClipboardCheck />
            <h3>No records to display</h3>
            <p>{empty}</p>
          </div>
        )}
      </div>
      {rows.length > 0 && (
        <div className="table-footer">
          <span>
            Showing {(current - 1) * 10 + 1}–
            {Math.min(current * 10, rows.length)} of {rows.length} records
          </span>
          <div>
            <button
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {current} / {pages}
            </span>
            <button
              aria-label="Next page"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function Progress({ value }: { value: number | null }) {
  return (
    <div className="progress-cell">
      <span>{value === null ? "Not Available" : `${value}%`}</span>
      <div className="progress">
        <i style={{ width: `${value || 0}%` }} />
      </div>
    </div>
  );
}
export default function Workspace({
  role,
  section,
}: {
  role: Role;
  section: string;
}) {
  const [data, setData] = useState<Overview | null>(null),
    [account, setAccount] = useState<Account | null>(null),
    [csrf, setCsrf] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState("name"),
    [modal, setModal] = useState<{
      title: string;
      fields: Field[];
      endpoint: string;
      method?: string;
      extra?: Record<string, unknown>;
      numbers?: string[];
    } | null>(null);
  const base = `/${role.toLowerCase()}`;
  const load = useCallback(async () => {
    try {
      const [me, res] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/overview"),
      ]);
      if (me.status === 401) {
        window.location.href = "/login";
        return;
      }
      const m = await me.json(),
        d = await res.json();
      if (!me.ok || !res.ok)
        throw new Error(d.error?.message || "Unable to load your workspace.");
      setAccount(m.data.user);
      setCsrf(m.data.csrfToken);
      setData(d.data);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModal(null);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".modal button:not([disabled]), .modal input, .modal select, .modal a[href]",
        ),
      );
      const first = elements[0],
        last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [modal]);
  async function mutate(endpoint: string, body: unknown = {}, method = "POST") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/${endpoint}`, {
        method,
        headers: { "Content-Type": "application/json", "x-csrf-token": csrf },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error?.message || "Request failed.");
      setNotice(result.data.message || "Changes saved successfully.");
      await load();
      return result.data;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  }
  function form(
    title: string,
    fields: Field[],
    endpoint: string,
    method = "POST",
    extra?: Record<string, unknown>,
    numbers?: string[],
  ) {
    setModal({ title, fields, endpoint, method, extra, numbers });
  }
  const departmentOptions =
    data?.departments.map((d) => ({ value: d.id, label: d.name })) || [];
  const courseOptions =
    data?.courses.map((c) => ({
      value: c.id,
      label: `${c.courseCode} — ${c.courseTitle}`,
    })) || [];
  const assignmentOptions =
    data?.assignments.map((a) => ({
      value: a.id,
      label: `${a.course.courseCode} · ${a.academicSession.sessionName} · ${a.semester}`,
    })) || [];
  const sessionOptions =
    data?.academicSessions.map((s) => ({
      value: s.id,
      label: s.sessionName,
    })) || [];
  const profileFields = (student: boolean): Field[] => [
    { name: "fullName", label: "Full name" },
    {
      name: student ? "matricNumber" : "staffId",
      label: student ? "Matriculation number" : "Staff ID",
    },
    { name: "departmentId", label: "Department", options: departmentOptions },
    ...(student
      ? [
          {
            name: "level",
            label: "Level",
            options: ["ND 1", "ND 2", "HND 1", "HND 2"].map((s) => ({
              value: s,
              label: s,
            })),
          },
        ]
      : []),
    { name: "username", label: "Username" },
    {
      name: "password",
      label: "Temporary password (12+ characters)",
      type: "password",
    },
    {
      name: "confirmPassword",
      label: "Confirm temporary password",
      type: "password",
    },
  ];
  async function submitModal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modal) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (
      fields.confirmPassword !== undefined &&
      fields.password !== fields.confirmPassword
    ) {
      setError("Passwords do not match.");
      return;
    }
    delete fields.confirmPassword;
    const payload: Record<string, unknown> = { ...fields, ...modal.extra };
    if (payload.isActive !== undefined)
      payload.isActive =
        payload.isActive === true || payload.isActive === "true";
    modal.numbers?.forEach((key) => (payload[key] = Number(payload[key])));
    try {
      await mutate(modal.endpoint, payload, modal.method);
      setModal(null);
    } catch {}
  }
  const matches = (value: string) =>
    value.toLowerCase().includes(query.toLowerCase());
  const name =
    account?.student?.fullName ||
    account?.lecturer?.fullName ||
    "Administrator";
  function person(name: string, sub: string) {
    return (
      <div className="person">
        <span className="avatar">{initials(name)}</span>
        <div>
          <b>{name}</b>
          <small>{sub}</small>
        </div>
      </div>
    );
  }
  function reportTable(rows: Overview["rows"]) {
    return (
      <Table
        headers={[
          "S/N",
          "Student",
          "Course",
          "Classes held",
          "Attended",
          "Attendance",
          "Threshold",
          "Status",
        ]}
        rows={rows
          .filter((r) =>
            matches(`${r.studentName} ${r.matricNumber} ${r.courseCode}`),
          )
          .map((r, i) => [
            i + 1,
            person(r.studentName, r.matricNumber),
            <div key="c">
              <b>{r.courseCode}</b>
              <small>
                {r.courseTitle}
                <br />
                {r.sessionName} · {r.semester}
              </small>
            </div>,
            r.held,
            r.attended,
            <Progress key="p" value={r.percentage} />,
            `${r.threshold}%`,
            <Status key="s" value={r.status} />,
          ])}
      />
    );
  }
  function dashboard() {
    if (!data) return null;
    const active = data.academicSessions.find((s) => s.isActive),
      activeRows = data.rows.filter((r) => r.academicSessionId === active?.id),
      low = activeRows.filter((r) => r.status === "Below Threshold");
    const distribution = [
      { name: "Below threshold", value: low.length },
      {
        name: "At risk",
        value: activeRows.filter((r) => r.status === "Warning").length,
      },
      {
        name: "Meets threshold",
        value: activeRows.filter((r) => r.status === "Meets Threshold").length,
      },
      {
        name: "No classes",
        value: activeRows.filter((r) => r.percentage === null).length,
      },
    ];
    return (
      <>
        <div className="welcome-banner">
          <div>
            <span className="eyebrow">
              {data.stats.activeSession} ACADEMIC SESSION
            </span>
            <h2>
              {role === "ADMIN"
                ? "A clearer view of every classroom."
                : `Welcome back, ${name.split(" ")[0]}.`}
            </h2>
            <p>
              {role === "STUDENT"
                ? "Keep track of your participation and make every class count."
                : "Monitor participation, support students, and keep your department moving forward."}
            </p>
          </div>
          <div className="banner-art">
            <GraduationCap size={68} />
            <span>KNOWLEDGE · PARTICIPATION · PROGRESS</span>
          </div>
        </div>
        {role === "STUDENT" && data.students[0] && (
          <div className="student-identity">
            <b>{data.students[0].fullName}</b>
            <span>{data.students[0].matricNumber}</span>
            <span>{data.students[0].level} · Computer Science</span>
          </div>
        )}
        {role === "STUDENT" && low.length > 0 && (
          <div className="alert warning">
            <AlertTriangle size={18} />
            <div>
              <b>Attendance needs your attention</b>
              <p>
                {low
                  .map(
                    (r) =>
                      `${r.courseCode}: ${r.percentage}% (minimum ${r.threshold}%)`,
                  )
                  .join(" · ")}
                . Contact your lecturer for academic support.
              </p>
            </div>
          </div>
        )}
        <div className={`stats-grid ${role === "ADMIN" ? "admin-stats" : ""}`}>
          {role === "ADMIN" ? (
            <>
              <Stat
                title="Total students"
                value={data.stats.students}
                caption="Registered in the department"
                icon={<Users size={19} />}
              />
              <Stat
                title="Teaching staff"
                value={data.stats.lecturers}
                caption="Lecturers in your directory"
                icon={<GraduationCap size={19} />}
              />
              <Stat
                title="Courses offered"
                value={data.stats.courses}
                caption="Across academic sessions"
                icon={<BookOpen size={19} />}
              />
              <Stat
                title="Below threshold"
                value={data.stats.belowThreshold}
                caption="Students needing academic attention"
                icon={<AlertTriangle size={19} />}
              />
              <Stat
                title="Academic session"
                value={data.stats.activeSession}
                caption="Current active academic year"
                icon={<CalendarDays size={19} />}
              />
              <Stat
                title="Finalized classes"
                value={data.stats.finalizedClasses}
                caption="Completed in the active session"
                icon={<ClipboardCheck size={19} />}
              />
            </>
          ) : (
            <>
              <Stat
                title={
                  role === "STUDENT" ? "Registered courses" : "Assigned courses"
                }
                value={
                  data.assignments.filter(
                    (a) => a.academicSessionId === active?.id,
                  ).length
                }
                caption="In the active academic session"
                icon={<BookOpen size={19} />}
              />
              <Stat
                title={
                  role === "STUDENT" ? "Classes attended" : "Enrolled students"
                }
                value={
                  role === "STUDENT" ? data.stats.attended : data.stats.students
                }
                caption={
                  role === "STUDENT"
                    ? `Out of ${data.stats.held} eligible classes`
                    : "Across your assigned courses"
                }
                icon={<Users size={19} />}
              />
              <Stat
                title="Overall attendance"
                value={
                  data.stats.percentage === null
                    ? "N/A"
                    : `${data.stats.percentage}%`
                }
                caption="Weighted by classes held"
                icon={<ClipboardCheck size={19} />}
              />
              <Stat
                title={
                  role === "STUDENT"
                    ? "Courses below threshold"
                    : "Classes held"
                }
                value={
                  role === "STUDENT" ? low.length : data.stats.finalizedClasses
                }
                caption="In the active academic session"
                icon={<AlertTriangle size={19} />}
              />
            </>
          )}
        </div>
        <div className="dashboard-columns">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>Attendance overview</h3>
                <p>Enrollment distribution · active session</p>
              </div>
              <span className="badge neutral">
                {data.stats.finalizedClasses} classes held
              </span>
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart
                  data={distribution}
                  barSize={40}
                  margin={{ left: -25, right: 20, top: 15 }}
                >
                  <CartesianGrid vertical={false} stroke="#edf0f3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: "#697689" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip cursor={{ fill: "#f5f7f8" }} />
                  <Bar dataKey="value" radius={[5, 5, 0, 0]}>
                    {distribution.map((d, i) => (
                      <Cell
                        key={d.name}
                        fill={["#d77770", "#e9b85d", "#4c987d", "#a6b1bd"][i]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-note">
              <span className="dot" /> Thresholds are configurable by
              department. Attendance supports academic review.
            </div>
          </section>
          <section className="panel quick-panel">
            <div className="panel-heading">
              <div>
                <h3>Your workspace</h3>
                <p>Make the next step a simple one</p>
              </div>
              <ArrowUpRight size={18} />
            </div>
            {(role === "ADMIN"
              ? [
                  [
                    "students",
                    "Manage students",
                    "Register and update student records",
                    Users,
                  ],
                  [
                    "assignments",
                    "Assign a course",
                    "Connect lecturers to course offerings",
                    Link2,
                  ],
                  [
                    "reports",
                    "Generate a report",
                    "Explore and export attendance records",
                    FileBarChart,
                  ],
                ]
              : role === "LECTURER"
                ? [
                    [
                      "record",
                      "Take attendance",
                      "Create and complete a class register",
                      ClipboardCheck,
                    ],
                    [
                      "courses",
                      "View my courses",
                      "Your assigned course offerings",
                      BookOpen,
                    ],
                    [
                      "reports",
                      "Course reports",
                      "Review progress and export results",
                      FileBarChart,
                    ],
                  ]
                : [
                    [
                      "attendance",
                      "View my attendance",
                      "Your course-by-course participation",
                      ClipboardCheck,
                    ],
                    [
                      "history",
                      "Class history",
                      "Review each attendance record",
                      Clock,
                    ],
                    [
                      "notices",
                      "Academic notices",
                      "See courses needing attention",
                      AlertTriangle,
                    ],
                  ]
            ).map(([href, title, description, Icon]) => {
              const I = Icon as typeof Users;
              return (
                <Link
                  className="quick-action"
                  href={`${base}/${href}`}
                  key={String(href)}
                >
                  <span className="quick-icon">
                    <I size={19} />
                  </span>
                  <div>
                    <b>{String(title)}</b>
                    <small>{String(description)}</small>
                  </div>
                  <ArrowRight size={16} />
                </Link>
              );
            })}
            <div className="session-note">
              <CalendarDays size={20} />
              <div>
                <b>{data.stats.activeSession}</b>
                <small>Current academic session</small>
              </div>
              <span className="badge green">Active</span>
            </div>
          </section>
        </div>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>
                {role === "STUDENT"
                  ? "Your course attendance"
                  : "Students requiring attention"}
              </h3>
              <p>
                {role === "STUDENT"
                  ? "Your participation across registered courses"
                  : "Below the configured minimum in the active session"}
              </p>
            </div>
            <Link
              className="text-link"
              href={`${base}/${role === "ADMIN" ? "reports" : "attendance"}`}
            >
              View all records <ArrowRight size={15} />
            </Link>
          </div>
          {reportTable(role === "STUDENT" ? activeRows : low)}
        </section>
        <div className="dashboard-columns">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>Course summaries</h3>
                <p>Finalized classes and weighted attendance</p>
              </div>
            </div>
            <Table
              headers={["Course", "Classes held", "Average attendance"]}
              rows={data.summaries
                .filter((s) => s.sessionName === data.stats.activeSession)
                .map((s) => [
                  <div key="c">
                    <b>{s.courseCode}</b>
                    <small>{s.courseTitle}</small>
                  </div>,
                  s.classes,
                  <Progress key="p" value={s.percentage} />,
                ])}
            />
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>
                  {role === "ADMIN" ? "Recent activity" : "Recent classes"}
                </h3>
                <p>
                  {role === "ADMIN"
                    ? "Authorized changes in your workspace"
                    : "Latest class sessions in your courses"}
                </p>
              </div>
            </div>
            <div className="activity-list">
              {role === "ADMIN"
                ? data.recentActivity.map((a) => (
                    <div className="activity" key={a.id}>
                      <span className="activity-icon">
                        <Check size={15} />
                      </span>
                      <div>
                        <b>{a.action.toLowerCase().replaceAll("_", " ")}</b>
                        <small>
                          {a.actor.username} ·{" "}
                          {new Date(a.timestamp).toLocaleString("en-GB", {
                            timeZone: "Africa/Lagos",
                          })}
                        </small>
                      </div>
                    </div>
                  ))
                : data.assignments
                    .flatMap((a) =>
                      a.classSessions.map((c) => ({
                        ...c,
                        code: a.course.courseCode,
                      })),
                    )
                    .sort((a, b) =>
                      String(b.classDate).localeCompare(String(a.classDate)),
                    )
                    .slice(0, 5)
                    .map((c) => (
                      <div className="activity" key={c.id}>
                        <span className="activity-icon">
                          <CalendarDays size={15} />
                        </span>
                        <div>
                          <b>
                            {c.code} · {c.topic}
                          </b>
                          <small>
                            {String(c.classDate).slice(0, 10)} · {c.status}
                          </small>
                        </div>
                      </div>
                    ))}
            </div>
          </section>
        </div>
      </>
    );
  }
  function adminDirectory(kind: "students" | "lecturers") {
    if (!data) return null;
    const student = kind === "students";
    const list = student ? data.students : data.lecturers;
    const filtered = list
      .filter((p) =>
        matches(
          `${p.fullName} ${"matricNumber" in p ? p.matricNumber : p.staffId}`,
        ),
      )
      .sort((a, b) =>
        sort === "name"
          ? a.fullName.localeCompare(b.fullName)
          : ("matricNumber" in a ? a.matricNumber : a.staffId).localeCompare(
              "matricNumber" in b ? b.matricNumber : b.staffId,
            ),
      );
    return (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>
              {student ? "Student" : "Lecturer"} directory{" "}
              <span className="count">{list.length}</span>
            </h3>
            <p>
              Manage profiles and account access. Historical records are
              preserved.
            </p>
          </div>
          <Button
            onClick={() =>
              form(
                `Register ${student ? "student" : "lecturer"}`,
                profileFields(student),
                kind,
              )
            }
          >
            <Plus size={16} />
            Register {student ? "student" : "lecturer"}
          </Button>
        </div>
        <div className="toolbar">
          <SearchBox query={query} setQuery={setQuery} />
          <select
            aria-label="Sort directory"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="name">Sort by name</option>
            <option value="id">Sort by identifier</option>
          </select>
        </div>
        <Table
          headers={[
            "Name",
            student ? "Matriculation number" : "Staff ID",
            ...(student ? ["Level"] : []),
            "Account",
            "Actions",
          ]}
          rows={filtered.map((p) => [
            person(p.fullName, p.user.username),
            "matricNumber" in p ? p.matricNumber : p.staffId,
            ...("level" in p ? [p.level] : []),
            <Status key="s" value={p.user.isActive ? "Active" : "Inactive"} />,
            <div className="row-actions" key="a">
              <button
                onClick={() =>
                  form(
                    "Edit profile",
                    [
                      {
                        name: "fullName",
                        label: "Full name",
                        value: p.fullName,
                      },
                      {
                        name: "username",
                        label: "Username",
                        value: p.user.username,
                      },
                      {
                        name: "matricNumber" in p ? "matricNumber" : "staffId",
                        label:
                          "matricNumber" in p
                            ? "Matriculation number"
                            : "Staff ID",
                        value: "matricNumber" in p ? p.matricNumber : p.staffId,
                      },
                      {
                        name: "departmentId",
                        label: "Department",
                        value: p.departmentId,
                        options: departmentOptions,
                      },
                      ...("level" in p
                        ? [
                            {
                              name: "level",
                              label: "Level",
                              value: p.level,
                              options: ["ND 1", "ND 2", "HND 1", "HND 2"].map(
                                (v) => ({ value: v, label: v }),
                              ),
                            },
                          ]
                        : []),
                      {
                        name: "isActive",
                        label: "Account status",
                        value: String(p.user.isActive),
                        options: [
                          { value: "true", label: "Active" },
                          { value: "false", label: "Inactive" },
                        ],
                      },
                    ],
                    `${kind}/${p.id}`,
                    "PATCH",
                  )
                }
              >
                Edit
              </button>
              <button
                onClick={() =>
                  form(
                    "Reset password",
                    [
                      {
                        name: "password",
                        label: "New temporary password (12+ characters)",
                        type: "password",
                      },
                      {
                        name: "confirmPassword",
                        label: "Confirm password",
                        type: "password",
                      },
                    ],
                    `users/${p.userId}/reset-password`,
                  )
                }
              >
                Reset password
              </button>
              <button
                disabled={!p.user.isActive || busy}
                onClick={() => {
                  if (
                    confirm(
                      "Deactivate this account? Attendance history will be preserved.",
                    )
                  )
                    void mutate(`${kind}/${p.id}`, {}, "DELETE").catch(
                      () => {},
                    );
                }}
              >
                Deactivate
              </button>
            </div>,
          ])}
        />
      </section>
    );
  }
  function courses() {
    if (!data) return null;
    return (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>
              {role === "ADMIN" ? "Course catalogue" : "Your course offerings"}
            </h3>
            <p>
              {role === "ADMIN"
                ? "Computer Science courses across academic sessions"
                : "Review your courses, class sessions, and attendance"}
            </p>
          </div>
          {role === "ADMIN" && (
            <Button
              onClick={() =>
                form(
                  "Create course",
                  [
                    { name: "courseCode", label: "Course code" },
                    { name: "courseTitle", label: "Course title" },
                    {
                      name: "departmentId",
                      label: "Department",
                      options: departmentOptions,
                    },
                  ],
                  "courses",
                )
              }
            >
              <Plus size={16} />
              Add course
            </Button>
          )}
        </div>
        <div className="toolbar">
          <SearchBox query={query} setQuery={setQuery} />
        </div>
        {role === "ADMIN" ? (
          <Table
            headers={["Course code", "Course title", "Department", "Actions"]}
            rows={data.courses
              .filter((c) => matches(`${c.courseCode} ${c.courseTitle}`))
              .map((c) => [
                <b key="c">{c.courseCode}</b>,
                c.courseTitle,
                data.departments.find((d) => d.id === c.departmentId)?.name,
                <button
                  key="e"
                  className="text-link"
                  onClick={() =>
                    form(
                      "Edit course",
                      [
                        {
                          name: "courseCode",
                          label: "Course code",
                          value: c.courseCode,
                        },
                        {
                          name: "courseTitle",
                          label: "Course title",
                          value: c.courseTitle,
                        },
                        {
                          name: "departmentId",
                          label: "Department",
                          value: c.departmentId,
                          options: departmentOptions,
                        },
                      ],
                      `courses/${c.id}`,
                      "PATCH",
                    )
                  }
                >
                  Edit course
                </button>,
              ])}
          />
        ) : (
          <Table
            headers={[
              "Course",
              "Session / semester",
              "Lecturer",
              "Classes held",
              "Attendance",
            ]}
            rows={data.summaries
              .filter((s) => matches(`${s.courseCode} ${s.courseTitle}`))
              .map((s) => [
                <div key="c">
                  <b>{s.courseCode}</b>
                  <small>{s.courseTitle}</small>
                </div>,
                `${s.sessionName} · ${s.semester}`,
                s.lecturer,
                s.classes,
                <Progress key="p" value={s.percentage} />,
              ])}
          />
        )}
      </section>
    );
  }
  function administration() {
    if (!data) return null;
    if (section === "assignments")
      return (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Lecturer assignments</h3>
              <p>
                Each offering belongs to one lecturer, session, and semester.
              </p>
            </div>
            <Button
              onClick={() =>
                form(
                  "Assign a course",
                  [
                    {
                      name: "courseId",
                      label: "Course",
                      options: courseOptions,
                    },
                    {
                      name: "lecturerId",
                      label: "Lecturer",
                      options: data.lecturers
                        .filter((l) => l.user.isActive)
                        .map((l) => ({ value: l.id, label: l.fullName })),
                    },
                    {
                      name: "academicSessionId",
                      label: "Academic session",
                      options: sessionOptions,
                    },
                    {
                      name: "semester",
                      label: "Semester",
                      options: [
                        { value: "FIRST", label: "First semester" },
                        { value: "SECOND", label: "Second semester" },
                      ],
                    },
                  ],
                  "assignments",
                )
              }
            >
              <Plus size={16} />
              Assign course
            </Button>
          </div>
          <Table
            headers={[
              "Course",
              "Lecturer",
              "Session",
              "Semester",
              "Students",
              "Actions",
            ]}
            rows={data.assignments.map((a) => [
              `${a.course.courseCode} — ${a.course.courseTitle}`,
              a.lecturer.fullName,
              a.academicSession.sessionName,
              a.semester,
              a.enrollments.length,
              <button
                className="text-link"
                key="edit"
                onClick={() =>
                  form(
                    "Reassign lecturer",
                    [
                      {
                        name: "lecturerId",
                        label: "Lecturer",
                        value: a.lecturerId,
                        options: data.lecturers
                          .filter((l) => l.user.isActive)
                          .map((l) => ({ value: l.id, label: l.fullName })),
                      },
                    ],
                    `assignments/${a.id}`,
                    "PATCH",
                  )
                }
              >
                Reassign lecturer
              </button>,
            ])}
          />
        </section>
      );
    if (section === "academic-sessions")
      return (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Academic sessions</h3>
              <p>
                The active session scopes dashboard statistics. Semesters belong
                to course offerings.
              </p>
            </div>
            <Button
              onClick={() =>
                form(
                  "Create academic session",
                  [{ name: "sessionName", label: "Session (e.g. 2026/2027)" }],
                  "academic-sessions",
                  "POST",
                  { isActive: false },
                )
              }
            >
              <Plus size={16} />
              New session
            </Button>
          </div>
          <Table
            headers={["Academic session", "Status", "Actions"]}
            rows={data.academicSessions.map((s) => [
              s.sessionName,
              <Status key="s" value={s.isActive ? "Active" : "Inactive"} />,
              <Button
                key="b"
                variant="outline"
                disabled={s.isActive || busy}
                onClick={() => {
                  if (confirm(`Activate ${s.sessionName}?`))
                    void mutate(
                      `academic-sessions/${s.id}`,
                      { isActive: true },
                      "PATCH",
                    ).catch(() => {});
                }}
              >
                Set active
              </Button>,
            ])}
          />
        </section>
      );
    if (section === "enrollments")
      return (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Student enrollments</h3>
              <p>
                Classes before the enrollment date do not count against a
                student.
              </p>
            </div>
            <Button
              onClick={() =>
                form(
                  "Enroll student",
                  [
                    {
                      name: "studentId",
                      label: "Student",
                      options: data.students
                        .filter((s) => s.user.isActive)
                        .map((s) => ({
                          value: s.id,
                          label: `${s.matricNumber} — ${s.fullName}`,
                        })),
                    },
                    {
                      name: "courseAssignmentId",
                      label: "Course offering",
                      options: assignmentOptions,
                    },
                  ],
                  "enrollments",
                )
              }
            >
              <UserPlus size={16} />
              Enroll student
            </Button>
          </div>
          <div className="toolbar">
            <SearchBox query={query} setQuery={setQuery} />
          </div>
          <Table
            headers={["Student", "Course", "Session", "Semester"]}
            rows={data.rows
              .filter((r) =>
                matches(`${r.studentName} ${r.matricNumber} ${r.courseCode}`),
              )
              .map((r) => [
                person(r.studentName, r.matricNumber),
                r.courseCode,
                r.sessionName,
                r.semester,
              ])}
          />
        </section>
      );
    if (section === "threshold")
      return (
        <div className="settings-grid">
          {data.departments.map((d) => {
            const s = data.settings.find((s) => s.departmentId === d.id);
            return (
              <section className="panel settings-panel" key={d.id}>
                <SlidersHorizontal className="settings-icon" />
                <h3>{d.name}</h3>
                <p>
                  Attendance thresholds guide academic review. They do not
                  independently determine examination eligibility.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void mutate(
                      "settings",
                      {
                        departmentId: d.id,
                        minimumPercentage: Number(f.get("minimumPercentage")),
                        warningMargin: Number(f.get("warningMargin")),
                      },
                      "PUT",
                    ).catch(() => {});
                  }}
                >
                  <label>
                    Minimum attendance (%)
                    <input
                      name="minimumPercentage"
                      type="number"
                      min={1}
                      max={100}
                      step="0.1"
                      defaultValue={s?.minimumPercentage ?? 75}
                      required
                    />
                  </label>
                  <label>
                    Warning margin (percentage points)
                    <input
                      name="warningMargin"
                      type="number"
                      min={0}
                      max={99}
                      step="0.1"
                      defaultValue={s?.warningMargin ?? 5}
                      required
                    />
                  </label>
                  <div className="alert info">
                    Below threshold: less than {s?.minimumPercentage ?? 75}%.
                    Warning: from {s?.minimumPercentage ?? 75}% to below{" "}
                    {(s?.minimumPercentage ?? 75) + (s?.warningMargin ?? 5)}%.
                    Meets threshold: at or above the warning range.
                  </div>
                  <Button disabled={busy}>Save threshold</Button>
                </form>
              </section>
            );
          })}
        </div>
      );
    return null;
  }
  function profile() {
    return (
      <section className="panel settings-panel">
        <div className="profile-heading">
          <span className="avatar large">{initials(name)}</span>
          <div>
            <h3>{name}</h3>
            <p>
              {account?.username} · {role}
            </p>
          </div>
        </div>
        {account?.student && (
          <div className="alert info">
            {account.student.matricNumber} · {account.student.level} · Computer
            Science
          </div>
        )}
        {account?.mustChangePassword && (
          <div className="alert warning">
            Your account has a temporary password. Change it before making
            changes in the system.
          </div>
        )}
        <h3>Change password</h3>
        <p>
          Use a unique password of at least 12 characters. You will be signed
          out after saving.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (f.get("newPassword") !== f.get("confirm")) {
              setError("New passwords do not match.");
              return;
            }
            try {
              await mutate("auth/password", {
                currentPassword: f.get("currentPassword"),
                newPassword: f.get("newPassword"),
              });
              window.location.href = "/login";
            } catch {}
          }}
        >
          <label>
            Current password
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <Button disabled={busy}>Update password</Button>
        </form>
      </section>
    );
  }
  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link className="brand" href={`${base}/dashboard`}>
          <BrandLogo />
          <div>
            KADPOLY<span>ATTENDANCE MANAGEMENT</span>
          </div>
        </Link>
        <button
          className="sidebar-close"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        >
          <X />
        </button>
        <div className="department-label">
          COMPUTER SCIENCE{" "}
          <span>
            {role === "ADMIN"
              ? "ADMIN PORTAL"
              : role === "LECTURER"
                ? "LECTURER PORTAL"
                : "STUDENT PORTAL"}
          </span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {navigation[role].map(([href, label, Icon]) => (
            <Link
              key={href}
              href={`${base}/${href}`}
              className={section === href ? "active" : ""}
              title={label}
            >
              <Icon size={18} />
              <span>{label}</span>
              {href === "reports" && <span className="nav-new">EXPORT</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note">
            <ShieldCheck size={23} />
            <div>
              <b>A secure academic space</b>
              <small>Your records. Protected.</small>
            </div>
          </div>
          <Link
            className={section === "profile" ? "active" : ""}
            href={`${base}/profile`}
          >
            <UserRound size={18} />
            <span>Account settings</span>
          </Link>
          <button
            onClick={() =>
              void mutate("auth/logout")
                .then(() => (window.location.href = "/login"))
                .catch(() => {})
            }
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
          <div className="sidebar-foot">
            KADUNA POLYTECHNIC <span>Knowledge for self-reliance</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              aria-label="Toggle sidebar"
              onClick={() => {
                setCollapsed(!collapsed);
                setMobile(!mobile);
              }}
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <span>/</span>
            <b>
              {section === "dashboard" ? "Overview" : sectionTitles[section]}
            </b>
          </div>
          <div className="topbar-right">
            <span className="term">
              <CalendarDays size={15} />
              {data?.stats.activeSession || "Academic session"}
            </span>
            <Link className="user-menu" href={`${base}/profile`}>
              <span className="avatar">{initials(name)}</span>
              <div>
                <b>{name}</b>
                <small>
                  {role === "ADMIN"
                    ? "Department administrator"
                    : role === "LECTURER"
                      ? "Lecturer"
                      : "Student"}
                </small>
              </div>
              <ChevronDown size={14} />
            </Link>
          </div>
        </header>
        <main className="content">
          <div className="page-heading">
            <div>
              <div className="label-kicker">
                KADUNA POLYTECHNIC / COMPUTER SCIENCE
              </div>
              <h1>
                {section === "dashboard"
                  ? role === "ADMIN"
                    ? "Department overview"
                    : role === "STUDENT"
                      ? "My attendance overview"
                      : "Teaching overview"
                  : sectionTitles[section]}
              </h1>
              <p>
                {section === "dashboard"
                  ? "Your attendance insights, organized and up to date."
                  : "Manage your academic records with confidence."}
              </p>
            </div>
            <div className="heading-actions">
              {section === "dashboard" && (
                <>
                  <Button variant="outline" asChild>
                    <Link
                      href={`${base}/${role === "STUDENT" ? "attendance" : "reports"}`}
                    >
                      <FileBarChart size={16} />
                      {role === "STUDENT" ? "My attendance" : "View reports"}
                    </Link>
                  </Button>
                  {role !== "STUDENT" && (
                    <Button asChild>
                      <Link
                        href={`${base}/${role === "ADMIN" ? "students" : "record"}`}
                      >
                        <Plus size={16} />
                        {role === "ADMIN"
                          ? "Manage students"
                          : "Take attendance"}
                      </Link>
                    </Button>
                  )}
                </>
              )}
              <button
                className="refresh"
                onClick={() => {
                  setError("");
                  void load();
                }}
                aria-label="Refresh data"
              >
                <RefreshCw size={17} />
              </button>
            </div>
          </div>
          {error && (
            <div role="alert" className="alert danger">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div role="status" className="alert success">
              <Check size={17} />
              {notice}
              <button
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {!data ? (
            <div className="loading-grid">
              {Array.from({ length: 6 }, (_, i) => (
                <div className="skeleton" key={i} />
              ))}
            </div>
          ) : (
            <>
              {section === "dashboard" && dashboard()}
              {(section === "students" || section === "lecturers") &&
                adminDirectory(section)}
              {section === "courses" && courses()}
              {[
                "assignments",
                "academic-sessions",
                "enrollments",
                "threshold",
              ].includes(section) && administration()}
              {section === "profile" && profile()}
              {section === "record" && (
                <AttendanceEditor data={data} mutate={mutate} busy={busy} />
              )}
              {["attendance", "history"].includes(section) && (
                <History data={data} role={role} mutate={mutate} busy={busy} />
              )}
              {section === "reports" && (
                <Reports
                  data={data}
                  reportTable={reportTable}
                  query={query}
                  setQuery={setQuery}
                />
              )}
              {section === "notices" && (
                <section className="panel settings-panel">
                  <h3>Attendance notices</h3>
                  <p>
                    These notices support academic review. Contact your lecturer
                    if you believe a record needs correction.
                  </p>
                  {data.rows
                    .filter((r) =>
                      ["Below Threshold", "Warning"].includes(r.status),
                    )
                    .map((r) => (
                      <div className="alert warning" key={r.id}>
                        <AlertTriangle size={20} />
                        <div>
                          <b>
                            {r.courseCode} — {r.courseTitle}
                          </b>
                          <p>
                            {r.percentage}% attendance · {r.status} · threshold{" "}
                            {r.threshold}% · {r.sessionName}
                          </p>
                        </div>
                      </div>
                    ))}
                  {!data.rows.some((r) =>
                    ["Below Threshold", "Warning"].includes(r.status),
                  ) && (
                    <div className="empty">
                      <Check />
                      <h3>You have no attendance warnings.</h3>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          <footer className="content-footer">
            <span>
              © {new Date().getFullYear()} Kaduna Polytechnic · Department of
              Computer Science
            </span>
            <span>
              <span className="dot" /> Attendance Management System
            </span>
          </footer>
        </main>
      </div>
      {modal && (
        <div className="modal-overlay">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
          >
            <div className="panel-heading">
              <h3>{modal.title}</h3>
              <button aria-label="Close dialog" onClick={() => setModal(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={submitModal}>
              {modal.fields.map((f, i) => (
                <label key={f.name}>
                  {f.label}
                  {f.options ? (
                    <select
                      name={f.name}
                      defaultValue={f.value}
                      required
                      autoFocus={i === 0}
                    >
                      {f.options.length === 0 && (
                        <option value="">No records available</option>
                      )}
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      autoFocus={i === 0}
                      name={f.name}
                      type={f.type || "text"}
                      defaultValue={f.value}
                      required={f.required !== false}
                      maxLength={f.type === "password" ? 128 : 150}
                      minLength={f.type === "password" ? 12 : undefined}
                    />
                  )}
                </label>
              ))}
              {error && (
                <div className="alert danger" role="alert">
                  {error}
                </div>
              )}
              <div className="modal-actions">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setModal(null)}
                >
                  Cancel
                </Button>
                <Button disabled={busy}>
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
function SearchBox({
  query,
  setQuery,
}: {
  query: string;
  setQuery: (s: string) => void;
}) {
  return (
    <div className="search-box">
      <Search size={17} />
      <input
        aria-label="Search records"
        placeholder="Search by name, number, or course…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </div>
  );
}
type Mutate = (
  endpoint: string,
  body?: unknown,
  method?: string,
) => Promise<any>;
function AttendanceEditor({
  data,
  mutate,
  busy,
}: {
  data: Overview;
  mutate: Mutate;
  busy: boolean;
}) {
  const [assignment, setAssignment] = useState(data.assignments[0]?.id || ""),
    [classId, setClassId] = useState(""),
    [marks, setMarks] = useState<Record<string, "PRESENT" | "ABSENT">>({}),
    [query, setQuery] = useState(""),
    [review, setReview] = useState(false);
  const offering = data.assignments.find((a) => a.id === assignment),
    cls = offering?.classSessions.find((c) => c.id === classId),
    eligible =
      offering?.enrollments.filter(
        (e) =>
          cls &&
          String(e.enrolledAt).slice(0, 10) <=
            String(cls.classDate).slice(0, 10),
      ) || [];
  const open = (id: string) => {
    setClassId(id);
    const c = offering?.classSessions.find((c) => c.id === id);
    setMarks(
      Object.fromEntries(
        c?.attendance.map((m) => [m.studentId, m.status]) || [],
      ),
    );
    setReview(false);
  };
  async function save(finalize: boolean) {
    try {
      await mutate(
        `class-sessions/${classId}/${finalize ? "finalize" : "draft"}`,
        {
          marks: Object.entries(marks).map(([studentId, status]) => ({
            studentId,
            status,
          })),
        },
        "PUT",
      );
      setReview(false);
    } catch {}
  }
  return (
    <>
      <section className="panel settings-panel wide">
        <h3>1. Select a course and class</h3>
        <p>
          Only courses assigned to your account are available. Drafts do not
          count toward attendance.
        </p>
        <label>
          Course offering
          <select
            value={assignment}
            onChange={(e) => {
              setAssignment(e.target.value);
              setClassId("");
              setMarks({});
            }}
          >
            {data.assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.course.courseCode} — {a.course.courseTitle} ·{" "}
                {a.academicSession.sessionName} · {a.semester}
              </option>
            ))}
          </select>
        </label>
        <label>
          Open an existing class
          <select value={classId} onChange={(e) => open(e.target.value)}>
            <option value="">Select a class session</option>
            {offering?.classSessions
              .filter((c) => c.status !== "CANCELLED")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {String(c.classDate).slice(0, 10)} · Session {c.sessionNumber}{" "}
                  · {c.topic} · {c.status}
                </option>
              ))}
          </select>
        </label>
        <details>
          <summary>+ Create a new class session</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                const c = await mutate("class-sessions", {
                  courseAssignmentId: assignment,
                  classDate: f.get("classDate"),
                  sessionNumber: Number(f.get("sessionNumber")),
                  topic: f.get("topic"),
                });
                setClassId(c.id);
                setMarks({});
              } catch {}
            }}
          >
            <div className="form-row">
              <label>
                Class date
                <input
                  name="classDate"
                  type="date"
                  required
                  defaultValue={new Date().toLocaleDateString("en-CA", {
                    timeZone: "Africa/Lagos",
                  })}
                />
              </label>
              <label>
                Session number
                <input
                  name="sessionNumber"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={1}
                  required
                />
              </label>
            </div>
            <label>
              Topic
              <input
                name="topic"
                minLength={2}
                maxLength={120}
                required
                placeholder="Topic taught in this class"
              />
            </label>
            <Button disabled={busy || !assignment}>Create class session</Button>
          </form>
        </details>
      </section>
      {cls && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>2. {review ? "Review your register" : "Mark attendance"}</h3>
              <p>
                {cls.topic} · {String(cls.classDate).slice(0, 10)} · Session{" "}
                {cls.sessionNumber}
              </p>
            </div>
            <Status value={cls.status} />
          </div>
          <div className="register-counts">
            <span>
              <b>{eligible.length}</b> eligible students
            </span>
            <span className="green-text">
              <b>
                {Object.values(marks).filter((s) => s === "PRESENT").length}
              </b>{" "}
              present
            </span>
            <span className="red-text">
              <b>{Object.values(marks).filter((s) => s === "ABSENT").length}</b>{" "}
              absent
            </span>
            <span>
              <b>{eligible.length - Object.keys(marks).length}</b> unmarked
            </span>
          </div>
          <div className="toolbar">
            <SearchBox query={query} setQuery={setQuery} />
            {cls.status === "DRAFT" && !review && (
              <>
                <Button
                  variant="outline"
                  onClick={() =>
                    setMarks(
                      Object.fromEntries(
                        eligible.map((e) => [e.studentId, "PRESENT"]),
                      ),
                    )
                  }
                >
                  Mark all present
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (confirm("Clear the unsaved marks?")) setMarks({});
                  }}
                >
                  Reset
                </Button>
              </>
            )}
          </div>
          <Table
            headers={["Student", "Matriculation number", "Attendance"]}
            rows={eligible
              .filter((e) =>
                `${e.student.fullName} ${e.student.matricNumber}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((e) => [
                e.student.fullName,
                e.student.matricNumber,
                <div className="mark-toggle" key="m">
                  {(["PRESENT", "ABSENT"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={marks[e.studentId] === status}
                      className={
                        marks[e.studentId] === status
                          ? status.toLowerCase()
                          : ""
                      }
                      disabled={cls.status !== "DRAFT" || review}
                      onClick={() =>
                        setMarks({ ...marks, [e.studentId]: status })
                      }
                    >
                      {marks[e.studentId] === status && <Check size={14} />}
                      {status === "PRESENT" ? "Present" : "Absent"}
                    </button>
                  ))}
                </div>,
              ])}
          />
          {cls.status === "DRAFT" && (
            <div className="register-actions">
              <p>
                {review
                  ? "Review every mark before finalizing. Changes then require an administrator."
                  : "Mark every eligible student to enable review."}
              </p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => (review ? setReview(false) : void save(false))}
              >
                {review ? "Back to marking" : "Save draft"}
              </Button>
              <Button
                disabled={busy || Object.keys(marks).length !== eligible.length}
                onClick={() => (review ? void save(true) : setReview(true))}
              >
                {review ? "Finalize attendance" : "Review register"}
              </Button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
function History({
  data,
  role,
  mutate,
  busy,
}: {
  data: Overview;
  role: Role;
  mutate: Mutate;
  busy: boolean;
}) {
  const [selected, setSelected] = useState(""),
    [query, setQuery] = useState("");
  const classes = data.assignments
    .flatMap((a) =>
      a.classSessions.map((c) => ({
        ...c,
        courseCode: a.course.courseCode,
        sessionName: a.academicSession.sessionName,
      })),
    )
    .filter((c) =>
      `${c.courseCode} ${c.topic} ${c.sessionName}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) => String(b.classDate).localeCompare(String(a.classDate)));
  const cls = classes.find((c) => c.id === selected);
  return (
    <>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Class attendance history</h3>
            <p>
              Draft and cancelled classes are excluded from attendance
              percentages.
            </p>
          </div>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} />
            Print record
          </Button>
        </div>
        <div className="toolbar">
          <SearchBox query={query} setQuery={setQuery} />
        </div>
        <Table
          headers={[
            "Course / session",
            "Class date",
            "Topic",
            "Status",
            role === "STUDENT" ? "My attendance" : "Register",
          ]}
          rows={classes.map((c) => [
            `${c.courseCode} · ${c.sessionName}`,
            `${String(c.classDate).slice(0, 10)} / #${c.sessionNumber}`,
            c.topic,
            <Status key="s" value={c.status} />,
            role === "STUDENT" ? (
              <Status
                key="m"
                value={
                  c.status === "FINALIZED"
                    ? c.attendance[0]?.status || "Not Available"
                    : "Not Available"
                }
              />
            ) : (
              <button
                key="v"
                className="text-link"
                onClick={() => setSelected(c.id)}
              >
                View register
              </button>
            ),
          ])}
        />
      </section>
      {cls && role !== "STUDENT" && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>
                {cls.courseCode} · {String(cls.classDate).slice(0, 10)}
              </h3>
              <p>
                {cls.topic} · Session {cls.sessionNumber}
              </p>
            </div>
            <Button variant="ghost" onClick={() => setSelected("")}>
              Close
            </Button>
          </div>
          <Table
            headers={[
              "Student",
              "Status",
              ...(role === "ADMIN" ? ["Actions"] : []),
            ]}
            rows={cls.attendance.map((m) => {
              const student = data.students.find((s) => s.id === m.studentId);
              return [
                student
                  ? `${student.fullName} · ${student.matricNumber}`
                  : m.studentId,
                <Status key="s" value={m.status} />,
                ...(role === "ADMIN"
                  ? [
                      <button
                        key="c"
                        disabled={busy || cls.status !== "FINALIZED"}
                        className="text-link"
                        onClick={() => {
                          const reason = prompt(
                            `Reason for changing this mark to ${m.status === "PRESENT" ? "ABSENT" : "PRESENT"} (at least 10 characters):`,
                          );
                          if (reason)
                            void mutate(`class-sessions/${cls.id}/correction`, {
                              studentId: m.studentId,
                              status:
                                m.status === "PRESENT" ? "ABSENT" : "PRESENT",
                              reason,
                            }).catch(() => {});
                        }}
                      >
                        Correct mark
                      </button>,
                    ]
                  : []),
              ];
            })}
          />
          {cls.status === "DRAFT" && (
            <div className="register-actions">
              <p>Cancel an unused draft to preserve its history.</p>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  if (confirm("Cancel this draft class?"))
                    void mutate(`class-sessions/${cls.id}/cancel`).catch(
                      () => {},
                    );
                }}
              >
                Cancel class
              </Button>
            </div>
          )}
        </section>
      )}
      {role === "STUDENT" && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Course attendance summary</h3>
              <p>
                Student: {data.students[0]?.fullName} ·{" "}
                {data.students[0]?.matricNumber}
              </p>
            </div>
          </div>
          <Table
            headers={[
              "Course",
              "Session",
              "Held",
              "Attended",
              "Percentage",
              "Status",
            ]}
            rows={data.rows.map((r) => [
              `${r.courseCode} — ${r.courseTitle}`,
              r.sessionName,
              r.held,
              r.attended,
              <Progress key="p" value={r.percentage} />,
              <Status key="s" value={r.status} />,
            ])}
          />
        </section>
      )}
    </>
  );
}
function Reports({
  data,
  reportTable,
  query,
  setQuery,
}: {
  data: Overview;
  reportTable: (r: Overview["rows"]) => ReactNode;
  query: string;
  setQuery: (s: string) => void;
}) {
  const [kind, setKind] = useState("course"),
    [assignment, setAssignment] = useState(""),
    [session, setSession] = useState(
      data.academicSessions.find((s) => s.isActive)?.id || "",
    ),
    [level, setLevel] = useState(""),
    [department, setDepartment] = useState(""),
    [student, setStudent] = useState("");
  let rows = data.rows.filter(
    (r) =>
      (!assignment || r.assignmentId === assignment) &&
      (!session || r.academicSessionId === session) &&
      (!level || r.level === level) &&
      (!department || r.departmentId === department) &&
      (!student || r.studentId === student) &&
      (kind !== "low" || r.status === "Below Threshold"),
  );
  const params = new URLSearchParams({
    ...(assignment ? { assignmentId: assignment } : {}),
    ...(session ? { academicSessionId: session } : {}),
    ...(level ? { level } : {}),
    ...(department ? { departmentId: department } : {}),
    ...(student ? { studentId: student } : {}),
  });
  return (
    <section className="panel report-panel">
      <div className="panel-heading">
        <div>
          <div className="report-brand">
            <BrandLogo />
            <h3>Kaduna Polytechnic</h3>
          </div>
          <p>Department of Computer Science · Attendance reports</p>
        </div>
        <div className="heading-actions">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} />
            Print
          </Button>
          <Button variant="outline" asChild>
            <a href={`/api/reports/${kind}?${params}&format=pdf`}>
              <Download size={16} />
              PDF
            </a>
          </Button>
          <Button asChild>
            <a href={`/api/reports/${kind}?${params}&format=xlsx`}>
              <Download size={16} />
              Excel
            </a>
          </Button>
        </div>
      </div>
      <div className="report-context">
        <b>
          {kind === "low"
            ? "Low attendance report"
            : kind === "student"
              ? "Student attendance record"
              : "Course attendance report"}
        </b>
        {assignment &&
          (() => {
            const a = data.assignments.find((a) => a.id === assignment);
            return a ? (
              <p>
                {a.course.courseCode} — {a.course.courseTitle} · Lecturer:{" "}
                {a.lecturer.fullName} · {a.academicSession.sessionName} ·{" "}
                {a.semester} semester
              </p>
            ) : null;
          })()}
        {student &&
          (() => {
            const s = data.students.find((s) => s.id === student);
            return s ? (
              <p>
                {s.fullName} · {s.matricNumber} · {s.level}
              </p>
            ) : null;
          })()}
        <p>
          Generated{" "}
          {new Date().toLocaleString("en-GB", { timeZone: "Africa/Lagos" })} WAT
        </p>
      </div>
      <div className="report-filters">
        <label>
          Report type
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setStudent("");
            }}
          >
            <option value="course">Course attendance</option>
            <option value="student">Student attendance</option>
            <option value="low">Low attendance</option>
          </select>
        </label>
        <label>
          Academic session
          <select value={session} onChange={(e) => setSession(e.target.value)}>
            <option value="">All sessions</option>
            {data.academicSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.sessionName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Course offering
          <select
            value={assignment}
            onChange={(e) => setAssignment(e.target.value)}
          >
            <option value="">All offerings</option>
            {data.assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.course.courseCode} · {a.academicSession.sessionName} ·{" "}
                {a.semester}
              </option>
            ))}
          </select>
        </label>
        <label>
          Level
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">All levels</option>
            {["ND 1", "ND 2", "HND 1", "HND 2"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Department
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="">All departments</option>
            {data.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {kind === "student" && (
          <label>
            Student
            <select
              value={student}
              onChange={(e) => setStudent(e.target.value)}
            >
              <option value="">All students</option>
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} · {s.matricNumber}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="report-summary">
        <span>
          <b>{new Set(rows.map((r) => r.studentId)).size}</b> students
        </span>
        <span>
          <b>
            {data.assignments
              .filter(
                (a) =>
                  (!assignment || a.id === assignment) &&
                  (!session || a.academicSessionId === session),
              )
              .reduce(
                (s, a) =>
                  s +
                  a.classSessions.filter((c) => c.status === "FINALIZED")
                    .length,
                0,
              )}
          </b>{" "}
          finalized classes
        </span>
        <span>
          <b>
            {(() => {
              const held = rows.reduce((s, r) => s + r.held, 0);
              return held
                ? `${((rows.reduce((s, r) => s + r.attended, 0) / held) * 100).toFixed(1)}%`
                : "Not Available";
            })()}
          </b>{" "}
          weighted average
        </span>
        <span>
          <b>{rows.filter((r) => r.status === "Below Threshold").length}</b>{" "}
          below-threshold enrollments
        </span>
      </div>
      <div className="toolbar">
        <SearchBox query={query} setQuery={setQuery} />
        <span className="muted">
          Generated{" "}
          {new Date().toLocaleDateString("en-GB", { timeZone: "Africa/Lagos" })}
        </span>
      </div>
      {reportTable(rows)}
      <div className="report-disclaimer">
        Attendance status supports academic review and does not independently
        determine examination eligibility. Exports include all records matching
        the report filters.
      </div>
    </section>
  );
}
