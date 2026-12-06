"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { MessageSquare, Bell, X, ArrowRight } from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useAppContext } from "@/hooks/useAppContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePathname } from "next/navigation";

interface MessageNotification {
  receiverId: string;
  isRead: boolean;
}

interface UnreadCountRequest {
  checkedAt: number;
  count?: number;
  request?: Promise<number>;
}

const unreadCountRequests = new Map<string, UnreadCountRequest>();
const UNREAD_COUNT_CACHE_MS = 750;

function fetchUnreadCount(userId: string): Promise<number> {
  const cached = unreadCountRequests.get(userId);
  if (cached?.request) return cached.request;
  if (cached?.count !== undefined && Date.now() - cached.checkedAt < UNREAD_COUNT_CACHE_MS) {
    return Promise.resolve(cached.count);
  }

  const entry: UnreadCountRequest = { checkedAt: Date.now() };
  const request = axios
    .get<MessageNotification[]>("/api/dbhandler?model=message")
    .then(({ data }) => {
      if (!Array.isArray(data)) throw new Error("The messages response was not a list.");
      const count = data.filter((message) => message.receiverId === userId && !message.isRead).length;
      entry.checkedAt = Date.now();
      entry.count = count;
      entry.request = undefined;
      return count;
    })
    .catch((error: unknown) => {
      if (unreadCountRequests.get(userId) === entry) unreadCountRequests.delete(userId);
      throw error;
    });
  entry.request = request;
  unreadCountRequests.set(userId, entry);
  return request;
}

function useUnreadCount() {
  const { user } = useAppContext();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showToast, setShowToast] = useState(false);
  const isFetching = React.useRef(false);

  const isAdmin = user.role === "admin" || user.role === "staff" || user.role === "professional";

  useEffect(() => {
    if (!user?.id || user.id === "nil") return;

    const checkMessages = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      try {
        const unreadCount = await fetchUnreadCount(user.id);
        
        const lastShownCount = Number.parseInt(sessionStorage.getItem("lastToastCount") || "0", 10);
        
        if (unreadCount > lastShownCount) {
          setShowToast(true);
          sessionStorage.setItem("lastToastCount", unreadCount.toString());
        }
        
        setUnreadCount(unreadCount);
      } catch (err) {
        console.error("Error fetching messages:", err);
      } finally {
        isFetching.current = false;
      }
    };

    void checkMessages();
    if (pathname !== "/pharmacist") return;
    const interval = setInterval(checkMessages, 30000);
    return () => clearInterval(interval);
  }, [user?.id, pathname]);

  return { unreadCount, showToast, setShowToast, isAdmin };
}

/** Bell icon intended to sit inside the navbar */
export const NotificationBell = () => {
  const { unreadCount } = useUnreadCount();
  return (
    <Link href="/pharmacist" title="Messages">
      <div className="relative p-1.5 rounded-full hover:bg-accent transition-colors cursor-pointer">
        <Bell className="w-5 h-5 text-foreground" />
        {unreadCount > 0 && (
          <Badge className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center p-0 text-[9px] font-black border border-background animate-bounce bg-destructive">
            {unreadCount > 9 ? "9+" : unreadCount}
          </Badge>
        )}
      </div>
    </Link>
  );
};

export const NotificationBadge = () => {
  const { unreadCount } = useUnreadCount();
  if (unreadCount === 0) return null;

  return (
    <Badge className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center border border-background bg-destructive p-0 text-[9px] font-black">
      {unreadCount > 9 ? "9+" : unreadCount}
    </Badge>
  );
};

/** Full notification UI — toast popup */
export const NotificationUI = () => {
  const { showToast, setShowToast, unreadCount, isAdmin } = useUnreadCount();

  return (
    <AnimatePresence>
      {showToast && unreadCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className="fixed bottom-24 left-6 z-[70] w-full max-w-[320px]"
        >
          <div className="bg-primary text-primary-foreground p-4 rounded-2xl shadow-2xl border-2 border-white/20 backdrop-blur-xl flex flex-col gap-3 relative overflow-hidden group">
            <div
              className="absolute top-0 right-0 p-1 opacity-50 hover:opacity-100 cursor-pointer"
              onClick={() => setShowToast(false)}
            >
              <X size={16} />
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <MessageSquare size={20} className="animate-pulse" />
              </div>
              <div>
                <p className="font-black text-sm">New Messages!</p>
                <p className="text-xs opacity-90 font-medium">
                  You have {unreadCount} unread message{unreadCount > 1 ? "s" : ""} from{" "}
                  {isAdmin ? "a patient" : "the pharmacist"}.
                </p>
              </div>
            </div>

            <Link href="/pharmacist" onClick={() => setShowToast(false)}>
              <Button
                variant="secondary"
                className="w-full h-10 rounded-xl font-black text-xs gap-2 group/btn shadow-lg"
              >
                Open Chat Section
                <ArrowRight size={14} className="group-hover/btn:translate-x-1 transition-transform" />
              </Button>
            </Link>

            <div className="absolute inset-0 bg-white/5 pointer-events-none group-hover:bg-white/10 transition-colors" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
