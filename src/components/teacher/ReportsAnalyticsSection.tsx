import { useState, useEffect } from "react";
import { fetchReportsAnalytics, downloadReportExport, ReportsAnalyticsData } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

export const ReportsAnalyticsSection = ({ students }: { students: Array<{ _id: string; name: string; email: string }> }) => {
  const { toast } = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [month, setMonth] = useState(today.slice(0, 7));
  const [regularMinPercent, setRegularMinPercent] = useState(75);
  const [irregularMinPercent, setIrregularMinPercent] = useState(40);
  const [studentId, setStudentId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [data, setData] = useState<ReportsAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchReportsAnalytics({
      date,
      weekStart,
      weekEnd: date,
      month,
      regularMinPercent,
      irregularMinPercent,
      studentId: studentId || undefined,
      status: statusFilter,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError("");
        }
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || "Unable to load reports.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [date, weekStart, month, regularMinPercent, irregularMinPercent, studentId, statusFilter]);

  const handleExport = async (
    type: "daily_goals" | "daily_reflections" | "weekly_submission" | "monthly_submission" | "student_complete" | "weekly_approval",
    format: "csv" | "xlsx"
  ) => {
    const key = `${type}:${format}`;
    setExporting(key);
    try {
      await downloadReportExport({
        type,
        format,
        date,
        weekStart,
        weekEnd: date,
        month,
        studentId: studentId || undefined,
        status: statusFilter,
      });
      toast({ title: "Report downloaded", description: `${type.replace("_", " ")} (${format.toUpperCase()})` });
    } catch (err: any) {
      toast({ title: "Export failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting("");
    }
  };

  const exportOptions: Array<{ type: "daily_goals" | "daily_reflections" | "weekly_submission" | "monthly_submission" | "student_complete" | "weekly_approval"; label: string }> = [
    { type: "daily_goals", label: "Daily Goal Report" },
    { type: "daily_reflections", label: "Daily Reflection Report" },
    { type: "weekly_submission", label: "Weekly Submission Report" },
    { type: "monthly_submission", label: "Monthly Submission Report" },
    { type: "student_complete", label: "Student-wise Complete Report" },
    { type: "weekly_approval", label: "Weekly Goal Approval Report" },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Report Filters & Category Thresholds</CardTitle>
          <CardDescription>Filter by day, week, month, student, or status and configure Regular / Irregular thresholds.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <Label className="text-xs">Day</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Week Start</Label>
            <Input type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Month</Label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Student</Label>
            <select aria-label="Filter by student" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">All Students</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <Label className="text-xs">Regular ≥ %</Label>
            <Input type="number" min={1} max={100} value={regularMinPercent} onChange={(e) => setRegularMinPercent(Number(e.target.value) || 75)} />
          </div>
          <div>
            <Label className="text-xs">Irregular ≥ %</Label>
            <Input type="number" min={0} max={99} value={irregularMinPercent} onChange={(e) => setIrregularMinPercent(Number(e.target.value) || 40)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export Reports (CSV / Excel)</CardTitle>
          <CardDescription>Applies your active date, student, and status filters before downloading.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {exportOptions.map((opt) => (
            <div key={opt.type} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
              <span className="font-medium truncate mr-2">{opt.label}</span>
              <div className="flex gap-1.5 shrink-0">
                <Button size="sm" variant="outline" disabled={Boolean(exporting)} onClick={() => handleExport(opt.type, "csv")}>
                  <Download className="h-3.5 w-3.5 mr-1" /> CSV
                </Button>
                <Button size="sm" variant="outline" disabled={Boolean(exporting)} onClick={() => handleExport(opt.type, "xlsx")}>
                  <Download className="h-3.5 w-3.5 mr-1" /> Excel
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : data && (
        <Tabs defaultValue="daily">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="daily">Daily Report ({data.daily.date})</TabsTrigger>
            <TabsTrigger value="weekly">Weekly Report</TabsTrigger>
            <TabsTrigger value="monthly">Monthly Report ({data.monthly.month})</TabsTrigger>
          </TabsList>

          <TabsContent value="daily" className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Active Students</p><p className="text-2xl font-bold">{data.daily.totalActiveStudents}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Goals Submitted</p><p className="text-2xl font-bold text-green-700">{data.daily.goalsSubmittedCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Goals Missed</p><p className="text-2xl font-bold text-amber-700">{data.daily.goalsNotSubmittedCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reflections Submitted</p><p className="text-2xl font-bold text-green-700">{data.daily.reflectionsSubmittedCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reflections Missed</p><p className="text-2xl font-bold text-amber-700">{data.daily.reflectionsNotSubmittedCount}</p></CardContent></Card>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Submitted Daily Goals ({data.daily.goalsSubmittedStudents.length})</CardTitle></CardHeader>
                <CardContent className="max-h-72 overflow-y-auto text-sm">
                  {data.daily.goalsSubmittedStudents.length === 0 ? <p className="text-muted-foreground">None for {data.daily.date}.</p> : (
                    <ul className="space-y-1">{data.daily.goalsSubmittedStudents.map((s) => <li key={s.id} className="flex justify-between border-b py-1"><span>{s.name}</span><Badge variant={s.hasReflection ? "default" : "secondary"}>{s.hasReflection ? "Goal + Reflection" : "Goal only"}</Badge></li>)}</ul>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Did Not Submit Daily Goal ({data.daily.goalsNotSubmittedStudents.length})</CardTitle></CardHeader>
                <CardContent className="max-h-72 overflow-y-auto text-sm">
                  {data.daily.goalsNotSubmittedStudents.length === 0 ? <p className="text-muted-foreground">All active students submitted!</p> : (
                    <ul className="space-y-1">{data.daily.goalsNotSubmittedStudents.map((s) => <li key={s.id} className="flex justify-between border-b py-1"><span>{s.name}</span><span className="text-xs text-muted-foreground">{s.email}</span></li>)}</ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="weekly" className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Regular (≥{data.filters.regularMinPercent}%)</p><p className="text-2xl font-bold text-green-700">{data.weekly.regularCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Irregular (≥{data.filters.irregularMinPercent}%)</p><p className="text-2xl font-bold text-amber-700">{data.weekly.irregularCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">At Risk (&lt;{data.filters.irregularMinPercent}%)</p><p className="text-2xl font-bold text-destructive">{data.weekly.atRiskCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Weekly Approvals</p><p className="text-sm font-semibold mt-1">{data.weekly.approvalStats.approved} Approved · {data.weekly.approvalStats.pending} Pending · {data.weekly.approvalStats.rejected} Rejected</p></CardContent></Card>
            </div>
            <Card>
              <CardHeader><CardTitle className="text-base">Student-wise Weekly Submission ({data.weekly.startDate} to {data.weekly.endDate})</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Phase</TableHead>
                      <TableHead>Days Submitted</TableHead>
                      <TableHead>Submission %</TableHead>
                      <TableHead>Category</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.weekly.studentStats.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell>{s.phase}</TableCell>
                        <TableCell>{s.daysSubmitted} / {s.totalDays}</TableCell>
                        <TableCell>{s.submissionPercent}%</TableCell>
                        <TableCell>
                          <Badge variant={s.category === "Regular" ? "default" : s.category === "Irregular" ? "secondary" : "destructive"}>{s.category}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="monthly" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Monthly Submission Trend ({data.monthly.month})</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(v) => String(v).slice(8)} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="goalsSubmitted" name="Goals Submitted" fill="#2563eb" />
                    <Bar dataKey="reflectionsSubmitted" name="Reflections Submitted" fill="#16a34a" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Improving Consistency ({data.monthly.improvingStudents.length})</CardTitle></CardHeader>
                <CardContent className="text-sm">
                  {data.monthly.improvingStudents.length === 0 ? <p className="text-muted-foreground">No students flagged improving this month.</p> : (
                    <ul className="space-y-1">{data.monthly.improvingStudents.map((s) => <li key={s.id} className="flex justify-between border-b py-1"><span>{s.name}</span><span className="text-green-700">{s.firstHalfDays} → {s.secondHalfDays} days</span></li>)}</ul>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Declining Consistency ({data.monthly.decliningStudents.length})</CardTitle></CardHeader>
                <CardContent className="text-sm">
                  {data.monthly.decliningStudents.length === 0 ? <p className="text-muted-foreground">No students flagged declining this month.</p> : (
                    <ul className="space-y-1">{data.monthly.decliningStudents.map((s) => <li key={s.id} className="flex justify-between border-b py-1"><span>{s.name}</span><span className="text-destructive">{s.firstHalfDays} → {s.secondHalfDays} days</span></li>)}</ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};
