import { useState, useEffect } from "react";
import { fetchAdminAuditLogs, AuditLogEntry } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";

const ACTION_OPTIONS = [
  "all",
  "GOAL_CREATED",
  "GOAL_UPDATED",
  "REFLECTION_SUBMITTED",
  "GOAL_APPROVED",
  "GOAL_REJECTED",
  "GOAL_CHANGES_REQUESTED",
  "WEEKLY_GOAL_RESUBMITTED",
  "FEEDBACK_ADDED",
  "FEEDBACK_UPDATED",
  "STUDENT_STATUS_CHANGED",
  "GOAL_DELETED",
];

export const ActivityHistorySection = ({ students }: { students: Array<{ _id: string; name: string; email: string }> }) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [studentId, setStudentId] = useState("");
  const [action, setAction] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchAdminAuditLogs({
      studentId: studentId || undefined,
      action,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      page,
      limit: 25,
    })
      .then((res) => {
        if (!cancelled) {
          setLogs(res.data.logs);
          setTotal(res.data.total);
          setError("");
        }
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || "Unable to load activity history.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [studentId, action, startDate, endDate, page]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity & Approval History (Audit Log)</CardTitle>
        <CardDescription>Immutable chronological log of goal submissions, reflections, approvals, feedback, and status changes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select aria-label="Filter by student" className="h-10 rounded-md border bg-background px-3 text-sm" value={studentId} onChange={(e) => { setStudentId(e.target.value); setPage(1); }}>
            <option value="">All Students</option>
            {students.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select aria-label="Filter by action" className="h-10 rounded-md border bg-background px-3 text-sm" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt === "all" ? "All Actions" : opt}</option>
            ))}
          </select>
          <Input type="date" aria-label="Start date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} />
          <Input type="date" aria-label="End date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} />
        </div>

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No activity records match these filters.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Performed By</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">{new Date(log.performedAt).toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline">{log.action}</Badge></TableCell>
                      <TableCell className="text-xs">{log.studentName || log.studentEmail}</TableCell>
                      <TableCell className="text-xs">{log.performedByName || log.performedByEmail}</TableCell>
                      <TableCell className="text-xs">
                        <p>{log.actionDescription || `${log.timeframe} (${log.goalId})`}</p>
                        {(log.previousValue !== null || log.updatedValue !== null) && (
                          <p className="text-muted-foreground mt-0.5">
                            {log.previousValue !== null ? `From: ${typeof log.previousValue === "string" ? log.previousValue : JSON.stringify(log.previousValue)} ` : ""}
                            {log.updatedValue !== null ? `→ To: ${typeof log.updatedValue === "string" ? log.updatedValue : JSON.stringify(log.updatedValue)}` : ""}
                          </p>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Page {page} ({total} total entries)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
