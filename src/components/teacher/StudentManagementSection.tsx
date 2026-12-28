import { useState, useEffect } from "react";
import {
  fetchManagedStudents,
  fetchStudentProfile,
  updateStudentStatus,
  approveAdminWeeklyGoal,
  rejectAdminWeeklyGoal,
  requestChangesAdminWeeklyGoal,
  addAdminFeedback,
  ManagedStudentRow,
  StudentProfileData,
  StudentAccountStatus,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, UserCheck, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const statusBadgeVariant = (status: string) => {
  if (status === "active") return "default";
  if (status === "inactive") return "secondary";
  return "destructive";
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
};

export const StudentManagementSection = ({ initialStudentId }: { initialStudentId?: string }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = ["admin", "aa"].includes(String(user?.role || "").toLowerCase());

  const [students, setStudents] = useState<ManagedStudentRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, dropout: 0 });
  const [phases, setPhases] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [statusDraft, setStatusDraft] = useState<StudentAccountStatus>("active");
  const [statusReason, setStatusReason] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const [weeklyActionNote, setWeeklyActionNote] = useState<Record<string, string>>({});
  const [busyGoalId, setBusyGoalId] = useState("");

  const [fbTarget, setFbTarget] = useState<{
    targetType: "daily_goal" | "weekly_goal" | "reflection";
    relatedGoalId: string;
    goalTextSnapshot: string;
    reflectionSnapshot: string;
  } | null>(null);
  const [fbComment, setFbComment] = useState("");
  const [fbSuggestions, setFbSuggestions] = useState("");
  const [savingFb, setSavingFb] = useState(false);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const res = await fetchManagedStudents({ search, status: statusFilter, phase: phaseFilter, page, limit: 15 });
      setStudents(res.data.students);
      setSummary(res.data.summary);
      setPhases(res.data.phases);
      setTotal(res.data.total);
      setError("");
    } catch (err: any) {
      setError(err.message || "Unable to load students.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [search, statusFilter, phaseFilter, page]);

  const openProfile = async (studentId: string) => {
    setProfileOpen(true);
    setProfileLoading(true);
    setFbTarget(null);
    try {
      const res = await fetchStudentProfile(studentId);
      setProfile(res.data);
      setStatusDraft(res.data.student.studentStatus);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (initialStudentId) {
      openProfile(initialStudentId);
    }
  }, [initialStudentId]);

  const handleStatusSave = async () => {
    if (!profile) return;
    setSavingStatus(true);
    try {
      await updateStudentStatus(profile.student.id, statusDraft, statusReason);
      toast({ title: "Status updated", description: `${profile.student.name} is now ${statusDraft}.` });
      setStatusReason("");
      await Promise.all([openProfile(profile.student.id), loadStudents()]);
    } catch (err: any) {
      toast({ title: "Status update failed", description: err.message, variant: "destructive" });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleWeeklyDecision = async (goalId: string, action: "approve" | "reject" | "changes") => {
    if (!profile) return;
    const note = (weeklyActionNote[goalId] || "").trim();
    if ((action === "reject" || action === "changes") && !note) {
      toast({ title: "Reason required", description: "Please enter a reason or requested changes first.", variant: "destructive" });
      return;
    }
    setBusyGoalId(goalId);
    try {
      if (action === "approve") await approveAdminWeeklyGoal(profile.student.id, goalId);
      else if (action === "reject") await rejectAdminWeeklyGoal(profile.student.id, goalId, note);
      else await requestChangesAdminWeeklyGoal(profile.student.id, goalId, note);
      toast({ title: "Weekly goal updated", description: `Action (${action}) completed.` });
      await openProfile(profile.student.id);
    } catch (err: any) {
      toast({ title: "Action failed", description: err.message, variant: "destructive" });
    } finally {
      setBusyGoalId("");
    }
  };

  const handleSubmitFeedback = async () => {
    if (!profile || !fbTarget || !fbComment.trim()) return;
    setSavingFb(true);
    try {
      await addAdminFeedback({
        studentId: profile.student.id,
        targetType: fbTarget.targetType,
        relatedGoalId: fbTarget.relatedGoalId,
        goalTextSnapshot: fbTarget.goalTextSnapshot,
        reflectionSnapshot: fbTarget.reflectionSnapshot,
        comment: fbComment.trim(),
        suggestions: fbSuggestions.trim(),
      });
      toast({ title: "Feedback saved", description: "Student has been notified." });
      setFbTarget(null);
      setFbComment("");
      setFbSuggestions("");
      await openProfile(profile.student.id);
    } catch (err: any) {
      toast({ title: "Feedback failed", description: err.message, variant: "destructive" });
    } finally {
      setSavingFb(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Students</p><p className="text-2xl font-bold">{summary.total}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Active</p><p className="text-2xl font-bold text-green-700">{summary.active}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Inactive</p><p className="text-2xl font-bold text-amber-700">{summary.inactive}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Dropout</p><p className="text-2xl font-bold text-destructive">{summary.dropout}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Student Directory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <Input
              placeholder="Search students by name or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            <select
              aria-label="Filter by status"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="dropout">Dropout</option>
            </select>
            <select
              aria-label="Filter by phase"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={phaseFilter}
              onChange={(e) => { setPhaseFilter(e.target.value); setPage(1); }}
            >
              <option value="all">All Phases</option>
              <option value="unassigned">Unassigned</option>
              {phases.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : students.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No students match the selected filters.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phase</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell>{s.email}</TableCell>
                        <TableCell>{s.currentPhase || "Unassigned"}</TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant(s.studentStatus)} className="capitalize">{s.studentStatus}</Badge>
                        </TableCell>
                        <TableCell>{formatDate(s.joinedAt)}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => openProfile(s.id)}>
                            <Eye className="h-4 w-4 mr-1" /> Profile
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Showing page {page} ({total} total)</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <Button size="sm" variant="outline" disabled={page * 15 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {profileLoading || !profile ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <DialogTitle>{profile.student.name}</DialogTitle>
                    <DialogDescription>
                      {profile.student.email} · Phase: {profile.student.currentPhase || "Unassigned"} · Joined: {formatDate(profile.student.joinedAt)}
                    </DialogDescription>
                  </div>
                  <Badge variant={statusBadgeVariant(profile.student.studentStatus)} className="capitalize">
                    {profile.student.studentStatus}
                  </Badge>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <div className="rounded border p-2"><p className="text-muted-foreground">Daily Goals</p><p className="text-lg font-semibold">{profile.summary.totalDailyGoals}</p></div>
                <div className="rounded border p-2"><p className="text-muted-foreground">Reflections</p><p className="text-lg font-semibold">{profile.summary.dailyReflectionsCount}</p></div>
                <div className="rounded border p-2"><p className="text-muted-foreground">Weekly Approved</p><p className="text-lg font-semibold">{profile.summary.approvedWeeklyGoals} / {profile.summary.totalWeeklyGoals}</p></div>
                <div className="rounded border p-2"><p className="text-muted-foreground">Feedback Given</p><p className="text-lg font-semibold">{profile.summary.feedbackCount}</p></div>
              </div>

              <div className="rounded-md border p-3 space-y-2 bg-muted/20">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <UserCheck className="h-4 w-4" /> Official Student Status
                </div>
                {isAdmin ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <select
                      aria-label="Official student status"
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value as StudentAccountStatus)}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="dropout">Dropout</option>
                    </select>
                    <Input
                      placeholder="Reason for status change (optional)"
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                    />
                    <Button size="sm" onClick={handleStatusSave} disabled={savingStatus}>
                      {savingStatus ? "Saving..." : "Update Status"}
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Current status: <strong className="capitalize">{profile.student.studentStatus}</strong>. Only an Admin can change official student status.
                  </p>
                )}
              </div>

              {fbTarget && (
                <div className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-2">
                  <p className="text-sm font-semibold">Add Feedback ({fbTarget.targetType.replace("_", " ")})</p>
                  <p className="text-xs text-muted-foreground truncate">{fbTarget.goalTextSnapshot}</p>
                  <Textarea placeholder="Comments..." value={fbComment} onChange={(e) => setFbComment(e.target.value)} />
                  <Textarea placeholder="Improvement suggestions (optional)..." value={fbSuggestions} onChange={(e) => setFbSuggestions(e.target.value)} />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleSubmitFeedback} disabled={savingFb || !fbComment.trim()}>
                      {savingFb ? "Saving..." : "Save Feedback"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setFbTarget(null)}>Cancel</Button>
                  </div>
                </div>
              )}

              <Tabs defaultValue="daily">
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="daily">Daily Goals & Reflections ({profile.dailyGoals.length})</TabsTrigger>
                  <TabsTrigger value="weekly">Weekly Goals ({profile.weeklyGoals.length})</TabsTrigger>
                  <TabsTrigger value="feedback">Feedback ({profile.feedbacks.length})</TabsTrigger>
                  <TabsTrigger value="history">Activity ({profile.auditLogs.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="daily" className="space-y-2 max-h-80 overflow-y-auto">
                  {profile.dailyGoals.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">No daily goals submitted.</p>
                  ) : profile.dailyGoals.map((g) => (
                    <div key={g.id} className="rounded border p-3 text-sm space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{g.date}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{g.status}</Badge>
                          <Button size="sm" variant="outline" onClick={() => setFbTarget({ targetType: "daily_goal", relatedGoalId: g.id, goalTextSnapshot: g.goal, reflectionSnapshot: "" })}>
                            Goal Feedback
                          </Button>
                          {(g.reflection || g.wentWell || g.challenges || g.left) && (
                            <Button size="sm" variant="outline" onClick={() => setFbTarget({ targetType: "reflection", relatedGoalId: g.id, goalTextSnapshot: g.goal, reflectionSnapshot: g.reflection || g.wentWell || g.challenges || g.left || "" })}>
                              Reflection Feedback
                            </Button>
                          )}
                        </div>
                      </div>
                      <p>{g.goal}</p>
                      {(g.reflection || g.wentWell || g.challenges || g.left) && (
                        <div className="mt-1 rounded bg-muted/40 p-2 text-xs text-muted-foreground space-y-0.5">
                          {g.reflection && <p><strong>Reflection:</strong> {g.reflection}</p>}
                          {g.wentWell && <p><strong>Went well:</strong> {g.wentWell}</p>}
                          {g.challenges && <p><strong>Challenges:</strong> {g.challenges}</p>}
                          {g.left && <p><strong>Left:</strong> {g.left}</p>}
                        </div>
                      )}
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="weekly" className="space-y-2 max-h-80 overflow-y-auto">
                  {profile.weeklyGoals.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">No weekly goals submitted.</p>
                  ) : profile.weeklyGoals.map((g) => (
                    <div key={g.id} className="rounded border p-3 text-sm space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{g.date}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant={g.status === "Approved" ? "default" : g.status === "Rejected" ? "destructive" : "secondary"}>{g.status}</Badge>
                          <Button size="sm" variant="outline" onClick={() => setFbTarget({ targetType: "weekly_goal", relatedGoalId: g.id, goalTextSnapshot: g.goal, reflectionSnapshot: g.reflection || "" })}>
                            Feedback
                          </Button>
                        </div>
                      </div>
                      <p>{g.goal}</p>
                      {g.status !== "Approved" && (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center pt-1">
                          <Input
                            placeholder="Comment / rejection reason..."
                            value={weeklyActionNote[g.id] || ""}
                            onChange={(e) => setWeeklyActionNote((prev) => ({ ...prev, [g.id]: e.target.value }))}
                          />
                          <div className="flex gap-2 shrink-0">
                            <Button size="sm" disabled={busyGoalId === g.id} onClick={() => handleWeeklyDecision(g.id, "approve")}>Approve</Button>
                            <Button size="sm" variant="outline" disabled={busyGoalId === g.id} onClick={() => handleWeeklyDecision(g.id, "changes")}>Request Changes</Button>
                            <Button size="sm" variant="destructive" disabled={busyGoalId === g.id} onClick={() => handleWeeklyDecision(g.id, "reject")}>Reject</Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="feedback" className="space-y-2 max-h-80 overflow-y-auto">
                  {profile.feedbacks.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">No teacher feedback recorded yet.</p>
                  ) : profile.feedbacks.map((f) => (
                    <div key={f._id} className="rounded border p-3 text-sm space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{f.authorName} · {f.targetType.replace("_", " ")}</span>
                        <span>{new Date(f.createdAt).toLocaleString()}</span>
                      </div>
                      <p>{f.comment}</p>
                      {f.suggestions && <p className="text-xs text-muted-foreground">Suggestions: {f.suggestions}</p>}
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="history" className="space-y-2 max-h-80 overflow-y-auto">
                  {profile.auditLogs.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">No activity history yet.</p>
                  ) : profile.auditLogs.map((l: any) => (
                    <div key={l._id || l.id} className="rounded border p-2 text-xs flex items-center justify-between gap-2">
                      <div>
                        <Badge variant="outline" className="mr-2">{l.action}</Badge>
                        <span>{l.actionDescription || `${l.performedByEmail} (${l.timeframe})`}</span>
                      </div>
                      <span className="text-muted-foreground shrink-0">{new Date(l.performedAt).toLocaleString()}</span>
                    </div>
                  ))}
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
