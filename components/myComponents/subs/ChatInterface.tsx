"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import axios from "axios";
import { format } from "date-fns";
import {
  Send,
  User as UserIcon,
  Check,
  CheckCheck,
  Loader2,
  ArrowLeft,
  MessageSquare,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAppContext } from "@/hooks/useAppContext";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/stock-pricing";
import { toast } from "sonner";

interface Message {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  createdAt: string;
  isRead: boolean;
  sender: {
    name: string;
    avatarUrl: string;
    role: string;
  };
}

interface UserListItem {
  id: string;
  name: string;
  avatarUrl: string;
  role: string;
  professionalType?: string | null;
  verificationStatus?: string;
  email?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

interface ProductPickerItem {
  id: string;
  name: string;
  price: number;
  images?: string[];
  category?: { name: string } | null;
}

interface ShoppingDraftItem {
  product: ProductPickerItem;
  quantity: number;
}

interface PharmacyReviewOrder {
  id: string;
  createdAt: string;
  customer: { id: string; name: string | null };
  products: { id: string; name: string; quantity: number; status: string }[];
}

export const ChatInterface = () => {
  const { user } = useAppContext();
  const [messages, setMessages] = useState<Message[]>([]);
  const [allUsers, setAllUsers] = useState<UserListItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [adminUser, setAdminUser] = useState<UserListItem | null>(null);
  const [search, setSearch] = useState("");
  const [shoppingMode, setShoppingMode] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductPickerItem[]>([]);
  const [shoppingDraft, setShoppingDraft] = useState<Record<string, ShoppingDraftItem>>({});
  const [isSearchingProducts, setIsSearchingProducts] = useState(false);
  const [isAttachingCart, setIsAttachingCart] = useState(false);
  const [pharmacyOrders, setPharmacyOrders] = useState<PharmacyReviewOrder[]>([]);
  const [reviewingItemId, setReviewingItemId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isAdmin = user.role === "admin" || user.role === "staff";
  const isVerifiedPharmacist = isAdmin;
  // ── For Customers: auto-select admin ──────────────────────────────
  useEffect(() => {
    if (!isAdmin) {
      axios.get<UserListItem>("/api/pharmacist/chat-recipient")
        .then(({ data }) => {
          setAdminUser(data);
          setSelectedUserId(data.id);
        })
        .catch((error) => {
          console.error("Failed to load pharmacy chat recipient:", error);
          toast.error(error.response?.data?.error || "Could not load the pharmacy chat.");
        });
    }
  }, [isAdmin]);

  // ── For Admin: fetch ALL non-admin users + their message metadata ──
  const fetchUsersWithMessages = async () => {
    if (!isAdmin) return;
    try {
      const [usersRes, msgsRes] = await Promise.all([
        axios.get("/api/dbhandler?model=user"),
        axios.get("/api/dbhandler?model=message"),
      ]);

      const nonAdminUsers: UserListItem[] = usersRes.data
        .filter((u: UserListItem) => u.role !== "admin" && u.role !== "staff")
        .map((u: any) => ({
          ...u,
          role: "customer",
          lastMessage: undefined,
          lastMessageTime: undefined,
          unreadCount: 0,
        }));

      const allMessages = msgsRes.data as Message[];

      // Attach last-message info to each user
      const enriched = nonAdminUsers.map((u) => {
        const convo = allMessages.filter(
          (m) => m.senderId === u.id || m.receiverId === u.id
        );
        const sorted = [...convo].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const last = sorted[0];
        const unread = convo.filter((m) => m.senderId === u.id && !m.isRead).length;

        return {
          ...u,
          lastMessage: last?.content,
          lastMessageTime: last?.createdAt,
          unreadCount: unread,
        };
      });

      // Sort: users with recent messages first, then alphabetically
      enriched.sort((a, b) => {
        if (a.lastMessageTime && b.lastMessageTime) {
          return new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime();
        }
        if (a.lastMessageTime) return -1;
        if (b.lastMessageTime) return 1;
        return (a.name || "").localeCompare(b.name || "");
      });

      setAllUsers(enriched);
    } catch (e) {
      console.error("Error loading users/messages", e);
    }
  };

  // ── Fetch messages for selected conversation ───────────────────────
  const fetchMessages = async () => {
    if (!selectedUserId || !user.id) return;
    try {
      const res = await axios.get(`/api/dbhandler?model=message`);
      const filtered = res.data
        .filter((msg: any) => {
          if (isAdmin) {
            return msg.senderId === selectedUserId || msg.receiverId === selectedUserId;
          } else {
            return msg.senderId === user.id || msg.receiverId === user.id;
          }
        })
        .sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      setMessages(filtered);

      // Mark unread incoming as read
      const unreadIncoming = filtered.filter((msg: any) =>
        !msg.isRead && (isAdmin ? msg.senderId === selectedUserId : msg.receiverId === user.id)
      );
      if (unreadIncoming.length > 0) {
        await Promise.all(
          unreadIncoming.map((msg: any) =>
            axios.put(`/api/dbhandler?model=message&id=${msg.id}`, { isRead: true })
          )
        );
        fetchUsersWithMessages(); // refresh unread counts
      }
    } catch (e) {
      console.error("Error fetching messages", e);
    }
  };

  const fetchPharmacyOrders = async () => {
    if (isAdmin && !selectedUserId) {
      setPharmacyOrders([]);
      return;
    }
    try {
      const query = isAdmin ? `?userId=${encodeURIComponent(selectedUserId || "")}` : "";
      const response = await axios.get<PharmacyReviewOrder[]>(`/api/pharmacist/orders${query}`);
      setPharmacyOrders(response.data);
    } catch (error) {
      console.error("Failed to load pharmacy review orders:", error);
      toast.error("Could not load prescription approval statuses.");
    }
  };

  // Initial load + polling
  useEffect(() => {
    fetchUsersWithMessages();
    fetchMessages();
    fetchPharmacyOrders();
    const interval = setInterval(() => {
      fetchUsersWithMessages();
      fetchMessages();
      fetchPharmacyOrders();
    }, 30000);
    return () => clearInterval(interval);
  }, [selectedUserId, user.id]);

  useEffect(() => {
    setShoppingMode(false);
    setProductQuery("");
    setSearchResults([]);
    setShoppingDraft({});
  }, [selectedUserId]);

  useEffect(() => {
    if (!shoppingMode || !isVerifiedPharmacist || !selectedUserId) return;
    const timeout = setTimeout(async () => {
      setIsSearchingProducts(true);
      try {
        const response = await axios.get("/api/dbhandler", {
          params: {
            model: "product",
            query: productQuery.trim(),
            card: "true",
            limit: 8,
          },
        });
        setSearchResults(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error("Failed to search products for pharmacist cart:", error);
        toast.error("Could not load products. Please try again.");
      } finally {
        setIsSearchingProducts(false);
      }
    }, 250);
    return () => clearTimeout(timeout);
  }, [shoppingMode, isVerifiedPharmacist, selectedUserId, productQuery]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUserId || !user.id) return;
    setLoading(true);
    try {
      await axios.post("/api/dbhandler?model=message", {
        content: newMessage,
        senderId: user.id,
        receiverId: selectedUserId,
      });
      setNewMessage("");
      await Promise.all([fetchMessages(), fetchUsersWithMessages()]);
      toast.success("Message sent to the pharmacist.");
    } catch (error) {
      console.error("Error sending message", error);
      toast.error("Could not send your message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAttachCart = async () => {
    if (!selectedUserId || !isVerifiedPharmacist) return;
    const items = Object.values(shoppingDraft);
    if (items.length === 0) return;

    setIsAttachingCart(true);
    try {
      await axios.post("/api/pharmacist/attach-cart", {
        customerId: selectedUserId,
        items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      });
      toast.success("Products added to the customer's cart.");
      setShoppingDraft({});
      setShoppingMode(false);
      await Promise.all([fetchMessages(), fetchUsersWithMessages()]);
    } catch (error) {
      console.error("Failed to attach products to customer cart:", error);
      toast.error("Could not attach products to the customer's cart.");
    } finally {
      setIsAttachingCart(false);
    }
  };

  const handlePrescriptionReview = async (
    orderId: string,
    cartItemId: string,
    status: "approved" | "rejected",
  ) => {
    setReviewingItemId(cartItemId);
    try {
      await axios.patch("/api/pharmacist/orders", { orderId, cartItemId, status });
      toast.success(status === "approved" ? "Prescription approved." : "Prescription not approved.");
      await Promise.all([fetchPharmacyOrders(), fetchMessages(), fetchUsersWithMessages()]);
    } catch (error) {
      console.error("Prescription review failed:", error);
      toast.error(axios.isAxiosError(error) ? error.response?.data?.error || "Could not update approval." : "Could not update approval.");
    } finally {
      setReviewingItemId(null);
    }
  };

  const addProductToDraft = (product: ProductPickerItem) => {
    setShoppingDraft((current) => ({
      ...current,
      [product.id]: {
        product,
        quantity: (current[product.id]?.quantity || 0) + 1,
      },
    }));
  };

  const updateDraftQuantity = (productId: string, quantity: number) => {
    setShoppingDraft((current) => {
      if (quantity <= 0) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      const item = current[productId];
      return item ? { ...current, [productId]: { ...item, quantity } } : current;
    });
  };

  const selectedUser = allUsers.find((u) => u.id === selectedUserId) || adminUser;

  const filteredUsers = allUsers.filter(
    (u) =>
      (u.name || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(search.toLowerCase())
  );

  // Not logged in
  if (user.email === "nil") {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] w-full max-w-5xl mx-auto border-2 border-dashed rounded-3xl bg-muted/20 gap-6 p-10 text-center">
        <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
          <MessageSquare size={48} className="text-primary opacity-40" />
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-black tracking-tight">Login Required</h2>
          <p className="text-muted-foreground max-w-xs mx-auto">
            You need to be logged in to chat with our licensed pharmacists and clinical staff.
          </p>
        </div>
        <Link href="/account">
          <Button size="lg" className="h-14 px-8 rounded-xl text-lg font-bold shadow-xl shadow-primary/20">
            Sign In to Chat
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative isolate mx-0 flex h-[80vh] min-h-[80vh] w-full max-w-none overflow-hidden rounded-none border-x-0 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/40 transition-shadow hover:shadow-lg hover:shadow-accent/50 md:mx-auto md:max-w-6xl md:rounded-2xl md:border md:border-accent/30">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -right-10 z-0 h-48 w-48 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-20 z-0 h-56 w-56 rounded-full bg-gradient-to-br from-transparent via-accent-green/15 to-accent-yellow/30 blur-3xl"
      />
      {/* Sidebar — always visible for admin */}
      {isAdmin && (
        <div className={`relative z-10 flex w-full flex-col border-r border-accent/20 bg-gradient-to-b from-background via-background to-accent/10 md:w-80 ${selectedUserId ? "hidden md:flex" : ""}`}>
          <div className="space-y-3 border-b border-accent/20 bg-gradient-to-r from-background via-accent/5 to-accent-secondary/10 p-4">
            <h2 className="text-xl font-bold text-accent-green">Customer Conversations</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users..."
                className="h-9 rounded-full border-accent/20 bg-background pl-9 text-xs shadow-sm focus-visible:ring-accent"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            <div className="flex flex-col">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground italic text-sm">No users found</div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`flex cursor-pointer items-center gap-3 border-b border-accent/10 p-3 transition-all hover:bg-gradient-to-r hover:from-background hover:via-accent/10 hover:to-accent-secondary/20 ${
                      selectedUserId === u.id ? "bg-gradient-to-r from-accent/15 via-accent/10 to-accent-secondary/25 shadow-sm shadow-accent/20 ring-1 ring-inset ring-accent/20" : ""
                    }`}
                  >
                    <Avatar className="h-10 w-10 shrink-0 border-2 border-accent/20 shadow-sm">
                      <AvatarImage src={u.avatarUrl} />
                      <AvatarFallback><UserIcon className="h-4 w-4" /></AvatarFallback>
                    </Avatar>
                    <div className="flex-1 overflow-hidden">
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="font-bold text-xs truncate">{u.name || "Anonymous"}</span>
                        {u.lastMessageTime && (
                          <span className="text-[10px] text-muted-foreground shrink-0 ml-1">
                            {format(new Date(u.lastMessageTime), "HH:mm")}
                          </span>
                        )}
                      </div>
                      <div className="flex justify-between items-center">
                        <p className="text-[10px] text-muted-foreground truncate italic flex-1">
                          {u.lastMessage || <span className="text-primary/60">No messages yet</span>}
                        </p>
                        {(u.unreadCount ?? 0) > 0 && (
                          <Badge className="h-4 w-4 p-0 flex items-center justify-center text-[9px] font-black bg-primary ml-1 shrink-0">
                            {u.unreadCount}
                          </Badge>
                        )}
                      </div>
                      <Badge
                        variant="outline"
                        className="text-[9px] h-4 px-1 mt-0.5 font-bold capitalize border-accent/20 text-accent-green"
                      >
                        {u.role === "professional" ? "customer" : u.role}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Main Chat Area */}
      <div className={`relative z-10 flex flex-1 flex-col ${isAdmin && !selectedUserId ? "hidden md:flex" : ""}`}>
        {selectedUserId ? (
          <>
            {/* Header */}
            <div className="flex items-center gap-4 border-b border-accent/20 bg-gradient-to-r from-background via-accent/10 to-accent-secondary/15 p-4 shadow-sm">
              {isAdmin && (
                <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSelectedUserId(null)}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              )}
              <Avatar className="h-10 w-10 border-2 border-accent-yellow/70 shadow-md shadow-accent/20">
                <AvatarImage src={selectedUser?.avatarUrl} />
                <AvatarFallback><UserIcon /></AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-bold text-sm">{isAdmin ? selectedUser?.name || "Customer" : "Pharmacy team"}</h3>
                {isAdmin && (
                  <p className="text-[10px] text-muted-foreground capitalize">{selectedUser?.role} · {selectedUser?.email}</p>
                )}
                {!isAdmin && (
                  <p className="flex items-center gap-1 text-[10px] font-medium text-accent-green dark:text-accent-yellow">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-green dark:bg-accent-yellow" />
                    Active now
                  </p>
                )}
              </div>
              {isVerifiedPharmacist && selectedUser?.role === "customer" && (
                <Button
                  type="button"
                  variant={shoppingMode ? "default" : "outline"}
                  size="sm"
                  aria-pressed={shoppingMode}
                  onClick={() => setShoppingMode((active) => !active)}
                  className="ml-auto shrink-0 gap-2 rounded-full border-accent/30"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span className="hidden sm:inline">{shoppingMode ? "Exit shop mode" : "Shop for customer"}</span>
                </Button>
              )}
            </div>

            {shoppingMode && isVerifiedPharmacist && selectedUser?.role === "customer" && (
              <section className="relative z-10 max-h-64 shrink-0 overflow-y-auto border-b border-accent/20 bg-gradient-to-br from-background/80 via-accent/10 to-accent-secondary/15 p-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={productQuery}
                        onChange={(event) => setProductQuery(event.target.value)}
                        placeholder="Search pharmacy products..."
                        className="h-9 rounded-full border-accent/25 bg-background pl-9 text-xs"
                      />
                    </div>
                    <div className="max-h-28 space-y-1 overflow-y-auto">
                      {isSearchingProducts ? (
                        <p className="p-2 text-xs text-muted-foreground">Searching products…</p>
                      ) : searchResults.length === 0 ? (
                        <p className="p-2 text-xs text-muted-foreground">No products found.</p>
                      ) : (
                        searchResults.map((product) => (
                          <div key={product.id} className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2 py-1.5">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">{product.name}</p>
                              <p className="text-[10px] text-muted-foreground">
                                ₦{formatPrice(product.price)}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              aria-label={`Add ${product.name}`}
                              className="h-7 w-7 shrink-0 rounded-full"
                              onClick={() => addProductToDraft(product)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-accent-green">
                        Cart for {selectedUser.name || "customer"}
                      </p>
                      <Badge variant="secondary">{Object.values(shoppingDraft).reduce((sum, item) => sum + item.quantity, 0)} items</Badge>
                    </div>
                    <div className="max-h-28 space-y-1 overflow-y-auto">
                      {Object.values(shoppingDraft).length === 0 ? (
                        <p className="p-2 text-xs text-muted-foreground">Add products to prepare this customer’s cart.</p>
                      ) : (
                        Object.values(shoppingDraft).map(({ product, quantity }) => (
                          <div key={product.id} className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2 py-1.5">
                            <p className="min-w-0 flex-1 truncate text-xs font-medium">{product.name}</p>
                            <div className="flex shrink-0 items-center gap-1">
                              <Button type="button" size="icon" variant="ghost" className="h-6 w-6" aria-label={`Decrease ${product.name} quantity`} onClick={() => updateDraftQuantity(product.id, quantity - 1)}>
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-5 text-center text-xs font-bold">{quantity}</span>
                              <Button type="button" size="icon" variant="ghost" className="h-6 w-6" aria-label={`Increase ${product.name} quantity`} onClick={() => updateDraftQuantity(product.id, quantity + 1)}>
                                <Plus className="h-3 w-3" />
                              </Button>
                              <Button type="button" size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground" aria-label={`Remove ${product.name}`} onClick={() => updateDraftQuantity(product.id, 0)}>
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 w-full rounded-full bg-gradient-to-r from-accent-green to-primary text-xs font-bold"
                      disabled={isAttachingCart || Object.keys(shoppingDraft).length === 0}
                      onClick={handleAttachCart}
                    >
                      {isAttachingCart ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShoppingCart className="mr-2 h-4 w-4" />}
                      Attach order to customer
                    </Button>
                  </div>
                </div>
              </section>
            )}

            {/* Messages */}
            <ScrollArea className="flex-1 bg-gradient-to-br from-background via-accent/5 to-accent-secondary/10 p-4 shadow-inner sm:p-6" ref={scrollRef}>
              <div className="flex flex-col gap-4">
                {pharmacyOrders.map((order) => (
                  <section key={order.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold">
                        Paid order #{order.id.slice(-8).toUpperCase()}
                        {isAdmin && ` · ${order.customer.name || "Customer"}`}
                      </p>
                      <Badge variant="outline">Pharmacy review</Badge>
                    </div>
                    <div className="space-y-2">
                      {order.products.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/80 px-2 py-2">
                          <div>
                            <p className="text-xs font-semibold">{item.name} × {item.quantity}</p>
                            <Badge
                              variant={item.status === "approved" ? "default" : item.status === "rejected" ? "destructive" : "secondary"}
                              className="mt-1 text-[9px] capitalize"
                            >
                              {item.status === "approved" ? "Approved" : item.status === "rejected" ? "Not approved" : "Approval pending"}
                            </Badge>
                          </div>
                          {isAdmin && item.status === "pending" && (
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={reviewingItemId === item.id}
                                onClick={() => handlePrescriptionReview(order.id, item.id, "approved")}
                              >
                                {reviewingItemId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Approve"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={reviewingItemId === item.id}
                                onClick={() => handlePrescriptionReview(order.id, item.id, "rejected")}
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
                    <MessageSquare size={40} className="opacity-20" />
                    <p className="text-sm">
                      {isAdmin
                        ? `No messages with ${selectedUser?.name || "this user"} yet. Say hello!`
                        : `Start your conversation with the pharmacist`}
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isOwn = isAdmin
                      ? msg.sender?.role === "admin" || msg.sender?.role === "staff"
                      : msg.senderId === user.id;

                    const prevMsg = messages[idx - 1];
                    const showTime = !prevMsg || new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 300000;

                    return (
                      <div key={msg.id} className="flex flex-col">
                        {showTime && (
                          <div className="flex justify-center my-4">
                            <span className="text-[10px] bg-muted px-2 py-1 rounded-full text-muted-foreground font-medium uppercase tracking-wider">
                              {format(new Date(msg.createdAt), "MMM d, HH:mm")}
                            </span>
                          </div>
                        )}
                        <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[80%] rounded-2xl p-3 text-sm shadow-md ${isOwn ? "rounded-tr-none bg-gradient-to-br from-accent-green to-primary text-primary-foreground shadow-accent/35" : "rounded-tl-none border border-accent/20 bg-gradient-to-br from-background via-background to-accent-secondary/10 text-foreground shadow-accent/10"}`}>
                            {msg.content}
                            <div className={`text-[9px] mt-1 flex justify-end gap-1 ${isOwn ? "text-primary-foreground/85" : "text-muted-foreground"}`}>
                              {format(new Date(msg.createdAt), "HH:mm")}
                              {isOwn && <CheckCheck className="h-3 w-3" />}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <form onSubmit={handleSendMessage} className="flex items-center gap-2 border-t border-accent/20 bg-gradient-to-r from-background via-accent/5 to-accent-secondary/10 p-3 sm:p-4">
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type your message..."
                className="h-12 flex-1 rounded-full border border-accent/20 bg-background px-6 text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:ring-accent"
              />
              <Button type="submit" size="icon" className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-accent-green to-accent text-primary-foreground shadow-md shadow-accent/40 hover:brightness-110" disabled={loading || !newMessage.trim()}>
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-10 text-center gap-6">
            <div className="flex h-32 w-32 items-center justify-center rounded-full border border-accent/20 bg-gradient-to-br from-accent-green/10 via-accent/10 to-accent-yellow/30 shadow-md shadow-accent/20">
              <MessageSquare size={64} className="text-accent-green opacity-50" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground mb-2">
                {isAdmin ? "Select a customer to chat" : "Start a conversation"}
              </h3>
              <p className="max-w-xs mx-auto">
                {isAdmin
                  ? "Select a customer from the list to start a conversation."
                  : "Send a message to the pharmacy team. Replies may take time; messages are not real-time."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
