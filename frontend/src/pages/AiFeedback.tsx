import { useMyReports } from "../api/queries";
import { Failed } from "../app/Status";
import { formatDate } from "../data/dates";

/** Your own reports on the AI in this project, with where each one stands. */
export function AiFeedback({ projectId }: { projectId: string }) {
  const reports = useMyReports(projectId);
  return (
    <section className="panel" aria-label="Your AI reports">
      <h2>Your AI reports</h2>
      <p className="quiet small">
        Reports you've made on AI due dates and chat answers. Only you see them here. Escalated ones are also read by the
        Threadline team to improve the AI.
      </p>
      {reports.isError && <Failed error={reports.error} />}
      {reports.data?.length === 0 && <p className="quiet small">No reports yet.</p>}
      {reports.data && reports.data.length > 0 && (
        <table className="report-table">
          <thead><tr><th>Date</th><th>What</th><th>Your comment</th><th>Escalated</th><th>Status</th></tr></thead>
          <tbody>
            {reports.data.map((report) => (
              <tr key={report.id}>
                <td>{formatDate(report.created_at.slice(0, 10))}</td>
                <td>{report.kind_label}</td>
                <td>{report.comment || "None"}</td>
                <td>{report.escalated ? "Yes" : "No"}</td>
                <td>{report.status_label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
