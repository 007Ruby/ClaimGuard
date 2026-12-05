import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useStaffReport, useStaffReports } from "../api/queries";
import type { StaffReportDetail } from "../api/types";
import { Failed, Loading } from "../app/Status";
import { useSession } from "../auth/session";
import { formatDate } from "../data/dates";
import { sendJson } from "../lib/api";
import { SnapshotView } from "./review/SnapshotView";

const STATUSES = [
  { value: "open", label: "Open" },
  { value: "reviewing", label: "Reviewing" },
  { value: "fixed", label: "Fixed" },
  { value: "wont_fix", label: "Won't fix" },
];

function ReviewForm({ report }: { report: StaffReportDetail }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(report.status);
  const [note, setNote] = useState(report.staff_note);
  const save = useMutation({
    mutationFn: () => sendJson(`/api/review/reports/${report.id}/`, "PATCH", { status, staff_note: note }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["review"] }),
  });
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <label className="field">
        Status
        <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          {STATUSES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="field">Team note (not shown to the customer)<textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <div><button type="submit" className="btn btn-primary" disabled={save.isPending}>Save review</button></div>
      {save.isSuccess && <p className="notice-ok" role="status">Saved.</p>}
      {save.isError && <Failed error={save.error} />}
    </form>
  );
}

function ReportDetail({ reportId }: { reportId: string }) {
  const report = useStaffReport(reportId);
  if (report.isPending) return <Loading />;
  if (report.isError) return <Failed error={report.error} />;
  const data = report.data;
  return (
    <article className="panel stack" aria-label="Report">
      <h2>{data.kind_label}</h2>
      <p className="quiet small">{data.company}, {data.project_name}. Reported by {data.reporter} on {formatDate(data.created_at.slice(0, 10))}.</p>
      <div>
        <h3>Their comment</h3>
        <p>{data.comment || "No comment."}</p>
      </div>
      <div>
        <h3>What the AI did, and what it relied on</h3>
        <SnapshotView snapshot={data.snapshot} />
      </div>
      <ReviewForm key={data.id} report={data} />
    </article>
  );
}

/** Threadline staff only: escalated reports from every company, to improve the AI. */
export function ReviewPage() {
  const session = useSession();
  const [status, setStatus] = useState("open");
  const [selected, setSelected] = useState<string | null>(null);
  const reports = useStaffReports(session.data?.is_staff ? status : "__none__");
  if (!session.data?.is_staff) return <p>This page is for the Threadline team.</p>;
  return (
    <div className="stack">
      <h1>AI reports</h1>
      <p className="quiet">Reports people escalated to the Threadline team. Opening one is recorded in that company's history.</p>
      <label className="field review-filter">
        Show
        <select value={status} onChange={(event) => { setStatus(event.target.value); setSelected(null); }}>
          {STATUSES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          <option value="">All</option>
        </select>
      </label>
      {reports.isError && <Failed error={reports.error} />}
      {reports.data?.length === 0 && <p className="quiet">No reports here.</p>}
      <div className="review-layout">
        <ul className="review-list" aria-label="Reports">
          {reports.data?.map((report) => (
            <li key={report.id}>
              <button type="button" className="thread" aria-current={report.id === selected ? "true" : undefined} onClick={() => setSelected(report.id)}>
                <strong>{report.kind_label}</strong>
                <span className="small quiet"> {report.company}, {formatDate(report.created_at.slice(0, 10))}</span>
              </button>
            </li>
          ))}
        </ul>
        {selected && <ReportDetail reportId={selected} />}
      </div>
    </div>
  );
}
