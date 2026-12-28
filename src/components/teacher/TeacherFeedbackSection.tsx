import { useState, useEffect } from "react";
import { fetchAdminFeedback, updateAdminFeedback, FeedbackItem } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export const TeacherFeedbackSection = ({ students }: { students: Array<{ _id: string; name: string; email: string }> }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = ["admin", "aa"].includes(String(user?.role || "").toLowerCase());

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [studentId, setStudentId] = useState("");
  const [targetType, setTargetType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState("");
  const [editComment, setEditComment] = useState("");
  const [editSuggestions, setEditSuggestions] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFeedback = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminFeedback({ studentId: studentId || undefined, targetType });
      setFeedbacks(res.data.feedbacks);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedback();
  }, [studentId, targetType]);

  const handleSaveEdit = async (feedbackId: string) => {
    if (!editComment.trim()) return;
    setSaving(true);
    try {
      await updateAdminFeedback(feedbackId, { comment: editComment.trim(), suggestions: editSuggestions.trim() });
      toast({ title: "Feedback updated" });
      setEditingId("");
      await loadFeedback();
    } catch (err: any) {
      toast({ title: "Update failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Feedback History</CardTitle>
        <CardDescription>Review and edit feedback left on student daily goals, weekly goals, and reflections.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <select aria-label="Filter feedback by student" className="h-10 rounded-md border bg-background px-3 text-sm" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">All Students</option>
            {students.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select aria-label="Filter feedback by type" className="h-10 rounded-md border bg-background px-3 text-sm" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
            <option value="all">All Types</option>
            <option value="daily_goal">Daily Goal</option>
            <option value="weekly_goal">Weekly Goal</option>
            <option value="reflection">Reflection</option>
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : feedbacks.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No feedback entries found. Open any student's goal or profile to add feedback.</p>
        ) : (
          <div className="space-y-3">
            {feedbacks.map((f) => {
              const canEdit = isAdmin || f.authorEmail?.toLowerCase() === String(user?.email || "").toLowerCase();
              return (
                <div key={f._id} className="rounded-md border p-4 space-y-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{f.studentName}</span>
                      <span className="text-muted-foreground text-xs ml-2">({f.studentEmail})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">{f.targetType.replace("_", " ")}</Badge>
                      <Badge variant={f.isReadByStudent ? "default" : "secondary"}>{f.isReadByStudent ? "Read" : "Unread"}</Badge>
                    </div>
                  </div>
                  {f.goalTextSnapshot && <p className="text-xs text-muted-foreground bg-muted/40 rounded p-2">Goal: {f.goalTextSnapshot}</p>}

                  {editingId === f._id ? (
                    <div className="space-y-2">
                      <Textarea value={editComment} onChange={(e) => setEditComment(e.target.value)} />
                      <Textarea placeholder="Suggestions..." value={editSuggestions} onChange={(e) => setEditSuggestions(e.target.value)} />
                      <div className="flex gap-2">
                        <Button size="sm" disabled={saving} onClick={() => handleSaveEdit(f._id)}>{saving ? "Saving..." : "Save"}</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId("")}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p>{f.comment}</p>
                      {f.suggestions && <p className="text-xs text-muted-foreground"><strong>Suggestions:</strong> {f.suggestions}</p>}
                      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                        <span>By {f.authorName} · {new Date(f.createdAt).toLocaleString()}</span>
                        {canEdit && (
                          <Button size="sm" variant="ghost" onClick={() => { setEditingId(f._id); setEditComment(f.comment); setEditSuggestions(f.suggestions || ""); }}>
                            <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
