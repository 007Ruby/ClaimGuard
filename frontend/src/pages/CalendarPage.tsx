import { useState } from "react";
import { Link } from "react-router-dom";
import { calendarDay } from "../data/calendar";
import { formatDate, monthGrid, parseIso } from "../data/dates";
import { useWorkspace } from "../data/WorkspaceProvider";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_ITEMS = 3;

export function CalendarPage() {
  const workspace = useWorkspace();
  const todayDate = parseIso(workspace.today);
  const [view, setView] = useState({ year: todayDate.getFullYear(), month: todayDate.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);

  const shift = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };
  const title = new Date(view.year, view.month, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const selectedDay = selected ? calendarDay(workspace, selected) : null;

  return (
    <>
      <div className="row calendar-head">
        <h1>{title}</h1>
        <div className="row push-right">
          <button type="button" className="btn" onClick={() => shift(-1)}>Previous month</button>
          <button type="button" className="btn" onClick={() => setView({ year: todayDate.getFullYear(), month: todayDate.getMonth() })}>Today</button>
          <button type="button" className="btn" onClick={() => shift(1)}>Next month</button>
        </div>
      </div>
      <div className="calendar" role="grid" aria-label={title}>
        {WEEKDAYS.map((day) => <div key={day} className="weekday" role="columnheader">{day}</div>)}
        {monthGrid(view.year, view.month).map((date) => {
          const day = calendarDay(workspace, date);
          const inMonth = parseIso(date).getMonth() === view.month;
          const hidden = day.entries.length - MAX_ITEMS;
          const hasDue = day.entries.some((entry) => entry.kind === "due");
          const classes = ["day", inMonth ? "" : "day-outside", date === workspace.today ? "day-today" : "", hasDue ? "day-has-due" : ""];
          return (
            <div key={date} role="gridcell" className={classes.join(" ")}>
              <button
                type="button"
                className="day-number"
                aria-label={`Open ${formatDate(date)}`}
                aria-pressed={selected === date}
                onClick={() => setSelected(date)}
              >
                {parseIso(date).getDate()}
              </button>
              <div className="day-items">
                {day.entries.slice(0, MAX_ITEMS).map((entry) => (
                  <Link key={entry.id} to={entry.to} className={entry.kind === "due" ? "day-item day-item-due" : "day-item"}>
                    {entry.label}
                  </Link>
                ))}
                {hidden > 0 && (
                  <button type="button" className="linklike small" onClick={() => setSelected(date)}>+{hidden} more</button>
                )}
                {day.emails.length > 0 && (
                  <button type="button" className="linklike small email-count" onClick={() => setSelected(date)}>
                    {day.emails.length} {day.emails.length === 1 ? "email" : "emails"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {selected && selectedDay && (
        <section className="day-panel" aria-label={`Activity on ${formatDate(selected)}`}>
          <h2>{formatDate(selected)}</h2>
          {selectedDay.entries.length === 0 && selectedDay.emails.length === 0 && (
            <p className="quiet">Nothing was recorded on this day.</p>
          )}
          {selectedDay.entries.length > 0 && (
            <ul>
              {selectedDay.entries.map((entry) => (
                <li key={entry.id}><Link to={entry.to} className={entry.kind === "due" ? "due-text" : ""}>{entry.label}</Link></li>
              ))}
            </ul>
          )}
          {selectedDay.emails.length > 0 && (
            <>
              <h3>Emails</h3>
              <ul>
                {selectedDay.emails.map((email) => <li key={email.id}><Link to={email.to}>{email.subject}</Link></li>)}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}
