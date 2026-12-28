import { useState, useEffect } from "react";
import { fetchNotifications, markNotificationRead, markAllNotificationsRead, AppNotification } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Bell, CheckCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export const NotificationsSection = ({
  onOpenStudent,
}: {
  onOpenStudent?: (studentId: string) => void;
}) => {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchNotifications(50);
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleClick = async (n: AppNotification) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n._id);
        setNotifications((prev) => prev.map((item) => (item._id === n._id ? { ...item, isRead: true } : item)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // non-blocking
      }
    }
    if (n.studentId && onOpenStudent) {
      onOpenStudent(n.studentId);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      toast({ title: "All notifications marked as read" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" /> Notifications
            {unreadCount > 0 && <Badge variant="destructive">{unreadCount} unread</Badge>}
          </CardTitle>
          <CardDescription>Click any notification to mark it read and jump to the relevant student.</CardDescription>
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4 mr-1" /> Mark all as read
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : notifications.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
              <button
                key={n._id}
                type="button"
                onClick={() => handleClick(n)}
                className={`w-full text-left rounded-md border p-3 transition-colors hover:bg-accent/50 ${
                  n.isRead ? "bg-background opacity-80" : "bg-primary/5 border-primary/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{n.title}</span>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {!n.isRead && <Badge variant="default">New</Badge>}
                    <span>{new Date(n.createdAt).toLocaleString()}</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{n.message}</p>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
