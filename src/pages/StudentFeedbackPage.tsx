import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  fetchMyFeedback,
  markFeedbackRead,
  AppNotification,
  FeedbackItem,
} from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Bell, MessageSquare, CheckCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const StudentFeedbackPage = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [unreadFeedback, setUnreadFeedback] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [nRes, fRes] = await Promise.all([fetchNotifications(50), fetchMyFeedback()]);
      setNotifications(nRes.data.notifications);
      setUnreadNotifs(nRes.data.unreadCount);
      setFeedbacks(fRes.data.feedbacks);
      setUnreadFeedback(fRes.data.unreadCount);
    } catch (err: any) {
      toast({ title: "Unable to load updates", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleNotificationClick = async (n: AppNotification) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n._id);
        setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
        setUnreadNotifs((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    if (n.relatedType === "weekly_goal") navigate("/student/weekly");
    else if (n.relatedType === "daily_goal" || n.relatedType === "reflection" || n.relatedType === "reminder") navigate("/student");
  };

  const handleMarkAllNotifications = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
      setUnreadNotifs(0);
      toast({ title: "All notifications marked as read" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleMarkFeedbackRead = async (feedbackId: string) => {
    try {
      await markFeedbackRead(feedbackId);
      setFeedbacks((prev) => prev.map((f) => (f._id === feedbackId ? { ...f, isReadByStudent: true } : f)));
      setUnreadFeedback((c) => Math.max(0, c - 1));
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Notifications & Teacher Feedback</h1>
          <p className="text-muted-foreground">Stay updated on reminders, weekly goal approvals, and teacher comments.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : (
          <Tabs defaultValue="notifications">
            <TabsList>
              <TabsTrigger value="notifications">
                <Bell className="h-4 w-4 mr-1.5" /> Notifications {unreadNotifs > 0 ? `(${unreadNotifs})` : ""}
              </TabsTrigger>
              <TabsTrigger value="feedback">
                <MessageSquare className="h-4 w-4 mr-1.5" /> Teacher Feedback {unreadFeedback > 0 ? `(${unreadFeedback})` : ""}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="notifications" className="mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Your Notifications</CardTitle>
                    <CardDescription>Click a notification to mark it read and open the related goal page.</CardDescription>
                  </div>
                  {unreadNotifs > 0 && (
                    <Button size="sm" variant="outline" onClick={handleMarkAllNotifications}>
                      <CheckCheck className="h-4 w-4 mr-1" /> Mark all read
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">You have no notifications yet.</p>
                  ) : notifications.map((n) => (
                    <button
                      key={n._id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left rounded-md border p-3 transition-colors hover:bg-accent/50 ${
                        n.isRead ? "bg-background opacity-80" : "bg-primary/5 border-primary/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm">{n.title}</span>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {!n.isRead && <Badge>New</Badge>}
                          <span>{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{n.message}</p>
                    </button>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="feedback" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Teacher Feedback</CardTitle>
                  <CardDescription>Comments and improvement suggestions from your teachers.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {feedbacks.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">No teacher feedback received yet.</p>
                  ) : feedbacks.map((f) => (
                    <div key={f._id} className={`rounded-md border p-4 space-y-2 text-sm ${f.isReadByStudent ? "" : "border-primary/40 bg-primary/5"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{f.authorName}</span>
                          <Badge variant="outline" className="capitalize">{f.targetType.replace("_", " ")}</Badge>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{new Date(f.createdAt).toLocaleString()}</span>
                          <Badge variant={f.isReadByStudent ? "secondary" : "default"}>{f.isReadByStudent ? "Read" : "Unread"}</Badge>
                        </div>
                      </div>
                      {f.goalTextSnapshot && <p className="text-xs bg-muted/40 rounded p-2 text-muted-foreground">Goal: {f.goalTextSnapshot}</p>}
                      <p>{f.comment}</p>
                      {f.suggestions && <p className="text-xs text-muted-foreground"><strong>Suggestions:</strong> {f.suggestions}</p>}
                      {!f.isReadByStudent && (
                        <Button size="sm" variant="outline" onClick={() => handleMarkFeedbackRead(f._id)}>Mark as Read</Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </AppLayout>
  );
};

export default StudentFeedbackPage;
