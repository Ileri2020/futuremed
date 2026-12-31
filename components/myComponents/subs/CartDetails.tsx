"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatPrice, getProductPrice, type ProductWithStock } from "@/lib/stock-pricing";
import axios from "axios";
import { Loader2, RefreshCcw, ShoppingCart, Plus, Search, ArrowLeftRight, Shield, MapPin, LocateFixed } from "lucide-react";
import React, { useEffect, useState } from "react";
import MonnifyPaymentButton from "@/components/payment/monnify";
// Check if Flutterwave hook exists
// import FlutterWaveButtonHook from "../../payment/flutterwavehook";
import { useAppContext } from "@/hooks/useAppContext";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useCart } from "@/hooks/use-cart";
import { toast } from "sonner";
import { appNameUpper, deliveryPricePerKm } from "@/data/env";
import { isSupermarketProduct } from "@/lib/supermarket";

interface CartDetailsProps {
    cartId: string;
    onPaymentSuccess?: () => void;
}

interface CartItem {
    id: string;
    quantity: number;
    pharmacyApprovalStatus?: string;
    product: (ProductWithStock & {
        images: string[];
        requiresPrescription?: boolean;
        regulatoryClassification?: string;
    }) | null;
    customName?: string;
    customPrice?: number;
    isSpecial?: boolean;
}

interface CartData {
    id: string;
    userId: string;
    name?: string;
    total: number;
    deliveryFee?: number;
    deliveryAddressId?: string | null;
    couponCode?: string | null;
    discountAmount?: number;
    affiliateId?: string | null;
    status: string;
    prescriptionUrl?: string;
    pharmacistSummary?: string;
    createdAt: string;
    products: CartItem[];
    payment?: {
        method: string;
        amount: number;
        tx_ref?: string;
    } | null;
}

const normalizeState = (state?: string | null): string | null => {
    if (!state) return null;
    return state.replace(/state/i, "").replace(/[-\s]/g, "_").trim();
};

interface Address {
    id: string;
    address?: string | null;
    formattedAddress?: string | null;
    city?: string | null;
    state?: string | null;
}

export function CartDetails({ cartId, onPaymentSuccess }: CartDetailsProps) {
    const [cart, setCart] = useState<CartData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user, setUser } = useAppContext();
    const { clearCart, addItem } = useCart();

    const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
    const [withDelivery, setWithDelivery] = useState(true);
    const [deliveryFeeQuote, setDeliveryFeeQuote] = useState(0);
    const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number | null>(null);
    const [deliveryQuoteError, setDeliveryQuoteError] = useState("");
    const [isQuotingDelivery, setIsQuotingDelivery] = useState(false);
    const [paymentCheckout, setPaymentCheckout] = useState<{ tx_ref: string; amount: number } | null>(null);
    const [isStartingCardPayment, setIsStartingCardPayment] = useState(false);
    const [isPayingWithWallet, setIsPayingWithWallet] = useState(false);
    const [addressSearch, setAddressSearch] = useState("");
    const [addressSuggestions, setAddressSuggestions] = useState<Array<{ placeId: string; description: string }>>([]);
    const [isSearchingAddress, setIsSearchingAddress] = useState(false);
    const [isLocatingAddress, setIsLocatingAddress] = useState(false);
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState("");

    // Replacement State
    const [replacingItem, setReplacingItem] = useState<CartItem | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [potentialReplacements, setPotentialReplacements] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => {
        if (searchQuery.length > 2) {
            const delayDebounceFn = setTimeout(async () => {
                setIsSearching(true);
                try {
                    const res = await axios.get(`/api/dbhandler?model=product`);
                    const data = Array.isArray(res.data) ? res.data : [];
                    setPotentialReplacements(data.filter((p: any) => 
                        p.name.toLowerCase().includes(searchQuery.toLowerCase())
                    ).slice(0, 5));
                } catch (err) {
                    console.error("Search failed", err);
                } finally {
                    setIsSearching(false);
                }
            }, 300);
            return () => clearTimeout(delayDebounceFn);
        } else {
            setPotentialReplacements([]);
        }
    }, [searchQuery]);

    const handleSwapItem = async (newProduct: any) => {
        if (!cart || !replacingItem) return;

        const oldPrice = (replacingItem.product?.price || 0) * replacingItem.quantity;
        const newPrice = (newProduct.price || 0) * replacingItem.quantity;
        const diff = oldPrice - newPrice;

        try {
            // 1. Delete old CartItem
            await axios.delete(`/api/dbhandler?model=cartItem&id=${replacingItem.id}`);
            
            // 2. Add new CartItem
            await axios.post(`/api/dbhandler?model=cartItem`, {
                cartId: cart.id,
                productId: newProduct.id,
                quantity: replacingItem.quantity
            });

            // 3. Update User Wallet if surplus (diff > 0) AND order is already paid/confirmed
            if (diff > 0 && isLocked) {
                const userRes = await axios.get(`/api/dbhandler?model=user&id=${cart.userId}`);
                const userData = userRes.data;
                const newBalance = (userData.walletBalance || 0) + diff;
                await axios.put(`/api/dbhandler?model=user&id=${cart.userId}`, {
                    walletBalance: newBalance
                });
                toast.success(`₦${formatPrice(diff)} refunded to user's wallet`);
            }

            // 4. Update cart total if NOT locked (so price change reflects in what they see to pay)
            if (!isLocked) {
                const newTotal = cart.total - diff;
                await axios.put(`/api/dbhandler?model=cart&id=${cart.id}`, {
                    total: newTotal
                });
            }

            // 5. Send message to user
            const messageContent = `[${appNameUpper} PHARMACY] Your order (ID: ${cart.id.slice(-6)}) has been updated by a pharmacist. Replaced "${replacingItem.product?.name}" with "${newProduct.name}". ${diff > 0 && isLocked ? `A surplus of ₦${formatPrice(diff)} has been credited to your Health Wallet.` : diff < 0 ? `Please note the balance difference of ₦${formatPrice(Math.abs(diff))} added to your total.` : `Total price adjusted.`}`;
            
            await axios.post(`/api/dbhandler?model=message`, {
                content: messageContent,
                senderId: user.id,
                receiverId: cart.userId
            });

            toast.success("Product replaced and user notified");
            setReplacingItem(null);
            setSearchQuery("");
            
            const freshCart = await axios.get(`/api/dbhandler?model=cart&id=${cart.id}`);
            setCart(Array.isArray(freshCart.data) ? freshCart.data[0] : freshCart.data);

        } catch (err) {
            console.error("Swap failed", err);
            toast.error("Failed to swap product");
        }
    };

    const handleWalletPayment = async () => {
        if (!cart || !user) return;
        if (withDelivery && (!selectedAddressId || isQuotingDelivery || deliveryQuoteError)) {
            toast.error(deliveryQuoteError || "Select a verified address or choose pickup.");
            return;
        }
        setIsPayingWithWallet(true);
        try {
            const response = await axios.post("/api/payment/wallet", {
                cartId: cart.id,
                addressId: selectedAddressId,
                deliveryMode: withDelivery ? "delivery" : "pickup",
            });
            setUser({ ...user, walletBalance: response.data.walletBalance });
            setCart((current) => current ? {
                ...current,
                status: "paid",
                total: response.data.total,
                deliveryFee: deliveryFee,
                deliveryAddressId: withDelivery ? selectedAddressId : null,
            } : null);
            setPaymentCheckout(null);
            toast.success("Order paid successfully via Health Wallet.");
            onPaymentSuccess?.();
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Wallet payment failed. Please try again.");
        } finally {
            setIsPayingWithWallet(false);
        }
    };

    const initiateCardPayment = async () => {
        if (!cart || !user) return;
        if (withDelivery && (!selectedAddressId || isQuotingDelivery || deliveryQuoteError)) {
            toast.error(deliveryQuoteError || "Select a verified address or choose pickup.");
            return;
        }
        setIsStartingCardPayment(true);
        try {
            const response = await axios.post("/api/payment", {
                userId: user.id,
                cartId: cart.id,
                items: validProducts.map((item) => ({
                    productId: item.product?.id || item.id,
                    quantity: item.quantity,
                    isSpecial: !!item.isSpecial,
                    customPrice: item.customPrice,
                    customName: item.customName,
                })),
                deliveryAddressId: selectedAddressId,
                deliveryMode: withDelivery ? "delivery" : "pickup",
                couponCode: cart.couponCode,
                affiliateId: cart.affiliateId,
            });
            setCart((current) => current ? {
                ...current,
                total: response.data.amount,
                deliveryFee: withDelivery ? deliveryFee : 0,
                deliveryAddressId: withDelivery ? selectedAddressId : null,
            } : null);
            setPaymentCheckout({ tx_ref: response.data.tx_ref, amount: response.data.amount });
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Could not prepare secure card payment.");
        } finally {
            setIsStartingCardPayment(false);
        }
    };

    useEffect(() => {
        if (user?.addresses?.length && !selectedAddressId) {
            setSelectedAddressId(user.addresses[0].id);
        }
    }, [user?.addresses, selectedAddressId]);

    const saveMapAddress = async (location: { placeId?: string; latitude?: number; longitude?: number }) => {
        try {
            const response = await axios.post("/api/shipping/addresses", {
                ...location,
                phone: user?.phone || user?.contact || "",
            });
            setUser({ ...user, addresses: [...(user?.addresses || []), response.data] });
            setSelectedAddressId(response.data.id);
            setAddressSearch("");
            setAddressSuggestions([]);
            toast.success("Verified delivery address saved.");
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Could not save this verified address.");
        }
    };

    const searchDeliveryAddresses = async () => {
        if (addressSearch.trim().length < 3) {
            toast.error("Enter at least 3 characters to search for an address.");
            return;
        }
        setIsSearchingAddress(true);
        setAddressSuggestions([]);
        try {
            const response = await axios.get("/api/shipping/places", { params: { q: addressSearch.trim() } });
            setAddressSuggestions(response.data.suggestions || []);
            if (!response.data.suggestions?.length) toast.info("No matching addresses found.");
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Address search is unavailable.");
        } finally {
            setIsSearchingAddress(false);
        }
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Location services are not available in this browser.");
            return;
        }
        setIsLocatingAddress(true);
        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                await saveMapAddress({ latitude: coords.latitude, longitude: coords.longitude });
                setIsLocatingAddress(false);
            },
            (error) => {
                setIsLocatingAddress(false);
                toast.error(error.message || "Could not access your current location.");
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    useEffect(() => {
        const fetchCartDetails = async () => {
            if (!cartId) return;
            setLoading(true);
            setError(null);
            try {
                // Fetching via dbhandler
                const res = await axios.get(`/api/dbhandler?model=cart&id=${cartId}`);
                if (res.data) {
                    // Usually an array if fetching all, but id fetch might return an array of 1 or object
                    const data = Array.isArray(res.data) ? res.data.find((c: any) => c.id === cartId) : res.data;
                    setCart(data);
                    setEditedName(data?.name || "");
                    if (data?.deliveryAddressId) setSelectedAddressId(data.deliveryAddressId);
                } else {
                    setError("Cart not found.");
                }
            } catch (err) {
                console.error("Failed to fetch cart details:", err);
                setError("Failed to load cart details.");
            } finally {
                setLoading(false);
            }
        };

        fetchCartDetails();
    }, [cartId]);

    const handleSaveName = async () => {
        if (!cart) return;
        try {
            await axios.put(`/api/dbhandler?model=cart&id=${cart.id}`, { name: editedName });
            setCart({ ...cart, name: editedName });
            setIsEditingName(false);
            toast.success("Cart name updated");
        } catch (err) {
            console.error("Failed to update name", err);
            toast.error("Failed to update cart name");
        }
    }

    const selectedAddress = user?.addresses?.find((a: Address) => a.id === selectedAddressId);
    
    // Safety check, handles DB nested products correctly if the structure is raw or transformed
    const validProducts = Array.isArray(cart?.products) ? cart.products : [];
    
    const subtotal = validProducts.reduce((acc, item) => {
        const price = item.isSpecial
            ? Number(item.customPrice) || 0
            : item.product
                ? getProductPrice(item.product)
                : 0;
        return acc + (price * (item?.quantity || 1));
    }, 0);

    const isLocked = cart?.status === "paid" || cart?.status === "completed" || cart?.status === "unconfirmed";

    const deliveryFee = isLocked
        ? (cart?.deliveryFee ?? 0)
        : withDelivery ? deliveryFeeQuote : 0;

    const totalAmount = isLocked
        ? (cart?.total || 0)
        : subtotal + deliveryFee;

    useEffect(() => {
        if (isLocked || !withDelivery || !selectedAddressId) {
            setDeliveryFeeQuote(0);
            setDeliveryDistanceKm(null);
            setDeliveryQuoteError("");
            setIsQuotingDelivery(false);
            return;
        }
        let active = true;
        setIsQuotingDelivery(true);
        setDeliveryQuoteError("");
        axios.post("/api/shipping/quote", { addressId: selectedAddressId })
            .then((response) => {
                if (!active) return;
                setDeliveryFeeQuote(Number(response.data.deliveryFee) || 0);
                setDeliveryDistanceKm(Number(response.data.distanceKm) || 0);
            })
            .catch((error) => {
                if (!active) return;
                setDeliveryFeeQuote(0);
                setDeliveryDistanceKm(null);
                setDeliveryQuoteError(error.response?.data?.error || "Could not calculate the delivery price.");
            })
            .finally(() => {
                if (active) setIsQuotingDelivery(false);
            });
        return () => {
            active = false;
        };
    }, [isLocked, selectedAddressId, withDelivery]);

    const handleMakeCurrent = () => {
        if (!cart) return;
        if (confirm("This will replace your current active cart with the items from this order. Continue?")) {
            const availableProducts = validProducts.filter((item) => {
                const product: any = (item as any).product || item;
                return !isSupermarketProduct(product);
            });
            if (availableProducts.length < validProducts.length) {
                toast.error("Supermarket products are temporarily unavailable.");
            }
            if (availableProducts.length === 0) return;
            clearCart();
            availableProducts.forEach(item => {
                const product: any = (item as any).product || item;
                addItem({
                    id: product.id,
                    name: product.name,
                    price: product.price,
                    images: product.images,
                    category: product.category || "General"
                }, item.quantity);
            });
            toast.success("Cart updated successfully!");
        }
    };

    const handleAddToCurrent = () => {
        if (!cart) return;
        const availableProducts = validProducts.filter((item) => {
            const product: any = (item as any).product || item;
            return !isSupermarketProduct(product);
        });
        if (availableProducts.length < validProducts.length) {
            toast.error("Supermarket products are temporarily unavailable.");
        }
        availableProducts.forEach(item => {
            const product = (item as any).product || item;
            addItem({
                id: product.id,
                name: product.name,
                price: product.price,
                images: product.images,
                category: product.category || "General"
            }, item.quantity);
        });
        if (availableProducts.length > 0) toast.success("Items added to your active cart!");
    };

    if (loading) {
        return (
            <Card className="w-full h-full min-h-[400px] flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </Card>
        );
    }

    if (error || !cart) {
        return (
            <Card className="w-full">
                <CardContent className="py-10 text-center text-muted-foreground">
                    {error || "Cart not found"}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="w-full h-full overflow-hidden flex flex-col border-none shadow-none lg:border lg:shadow-sm">
            <CardHeader className="bg-muted/30 pb-4 border-b mb-4">
                <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                             {isEditingName ? (
                                 <div className="flex items-center gap-2">
                                     <input 
                                         className="h-8 rounded border px-2 text-sm max-w-[150px]"
                                         value={editedName}
                                         onChange={(e) => setEditedName(e.target.value)}
                                         placeholder="Name this cart..."
                                     />
                                     <Button size="sm" onClick={handleSaveName}>Save</Button>
                                     <Button size="sm" variant="ghost" onClick={() => setIsEditingName(false)}>Cancel</Button>
                                 </div>
                             ) : (
                                 <CardTitle className="text-xl font-semibold flex items-center gap-2 group cursor-pointer" onClick={() => setIsEditingName(true)}>
                                     {cart?.name || (isLocked ? "Order Details" : "Review & Pay")}
                                     <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 font-normal ml-2">(Edit Name)</span>
                                 </CardTitle>
                             )}
                        </div>
                        <Badge variant={cart?.status === 'paid' ? "default" : cart?.status === 'unconfirmed' ? "outline" : "secondary"}>
                            {cart?.status || "Pending"}
                        </Badge>
                    </div>

                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={handleAddToCurrent}>
                            <Plus className="mr-2 h-3 w-3" /> Add to Cart
                        </Button>
                        <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={handleMakeCurrent}>
                            <RefreshCcw className="mr-2 h-3 w-3" /> Make Current
                        </Button>
                    </div>

                    {/* Prescription Image View */}
                    {cart?.prescriptionUrl && (
                        <div className="mt-2 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground px-1">Prescription Snapshot</label>
                            <div className="relative aspect-video w-full rounded-xl overflow-hidden border shadow-sm group">
                                <img src={cart.prescriptionUrl} alt="Prescription" className="w-full h-full object-contain bg-background" />
                                <a 
                                    href={cart.prescriptionUrl} 
                                    target="_blank" 
                                    className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-bold"
                                >
                                    View Full Image
                                </a>
                            </div>
                        </div>
                    )}

                    {/* Pharmacist Summary Row */}
                    {(cart?.pharmacistSummary || (user?.role === "admin" || user?.role === "staff")) && (
                        <div className="mt-2 p-3 bg-primary/5 rounded-xl border border-primary/20 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                                    Pharmacist's Medical Summary
                                </label>
                                {(user?.role === "admin" || user?.role === "staff") && (
                                    <Badge variant="outline" className="text-[8px] h-4">Admin Access</Badge>
                                )}
                            </div>
                            
                            {(user?.role === "admin" || user?.role === "staff") ? (
                                <div className="space-y-2">
                                    <textarea 
                                        className="w-full min-h-[80px] text-xs p-2 rounded-lg border bg-background focus:ring-1 focus:ring-primary outline-none transition-all"
                                        placeholder="Enter dosage instructions, precautions, and medical notes..."
                                        value={cart?.pharmacistSummary || ""}
                                        onChange={(e) => setCart(prev => prev ? ({ ...prev, pharmacistSummary: e.target.value }) : null)}
                                    />
                                    <Button 
                                        size="sm" 
                                        className="h-7 text-[10px] font-bold w-full"
                                        onClick={async () => {
                                            try {
                                                await axios.put(`/api/dbhandler?model=cart&id=${cart?.id}`, { pharmacistSummary: cart?.pharmacistSummary });
                                                toast.success("Summary updated successfully");
                                            } catch (err) {
                                                toast.error("Failed to save summary");
                                            }
                                        }}
                                    >
                                        Save Summary
                                    </Button>
                                </div>
                            ) : (
                                <p className="text-xs font-medium text-foreground/80 leading-relaxed italic">
                                    "{cart?.pharmacistSummary}"
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </CardHeader>

            <CardContent className="flex-1 overflow-auto p-0 px-1">
                <div className="flex flex-col h-full">
                    <div className="flex-1 overflow-y-auto px-4 space-y-4 pb-4">
                        <AnimatePresence>
                            {validProducts.map((item: any) => {
                                const isSpecial = item.isSpecial;
                                const product: any = (item as any).product || item;
                                const imageUrl = isSpecial ? "/placeholder.jpg" : (product.images?.[0] || "/placeholder.jpg");
                                const displayName = isSpecial ? (item.customName || item.name) : (product?.name ?? "Unnamed product");
                                const currentPrice = isSpecial ? (item.customPrice || 0) : (product?.price || 0);

                                return (
                                    <motion.div
                                        key={item.id}
                                        className={cn(
                                            "flex flex-col rounded-lg border bg-card p-3 shadow-sm",
                                            isSpecial && "border-primary/20 bg-primary/5"
                                        )}
                                    >
                                        <div className="flex gap-4">
                                            <img
                                                src={imageUrl}
                                                alt={displayName}
                                                className="h-20 w-20 rounded-xl object-cover bg-muted border"
                                            />
                                            <div className="flex-1 flex flex-col justify-between">
                                                <div className="flex justify-between items-start gap-2">
                                                    <div className="space-y-1">
                                                        <Link href={isSpecial ? "#" : `/store/${product?.id}`} className="text-sm font-bold line-clamp-2 hover:underline decoration-primary">
                                                            {displayName}
                                                            {item.bulkName && <span className="text-xs ml-2 text-primary font-black uppercase">({item.bulkName})</span>}
                                                        </Link>
                                                        {isSpecial && (
                                                            <Badge variant="secondary" className="text-[8px] h-4 bg-primary/20 text-primary border-none">
                                                                Special Order / Scarce
                                                            </Badge>
                                                        )}
                                                        {(isSpecial || product?.requiresPrescription ||
                                                            product?.regulatoryClassification === "Prescription Medicine") && (
                                                            <div className="flex flex-wrap gap-1">
                                                                <Badge variant="outline" className="text-[8px] h-4 border-amber-500/40 text-amber-700">
                                                                    Requires pharmacy approval
                                                                </Badge>
                                                                <Badge variant="secondary" className="text-[8px] h-4">
                                                                    {item.pharmacyApprovalStatus === "approved" ? "Approved" :
                                                                        item.pharmacyApprovalStatus === "rejected" ? "Not approved" : "Approval pending"}
                                                                </Badge>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {(user?.role === "admin" || user?.role === "staff") && !isSpecial && (
                                                        <Button 
                                                            variant="ghost" 
                                                            size="icon" 
                                                            className="h-8 w-8 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                                                            onClick={() => setReplacingItem(item)}
                                                        >
                                                            <ArrowLeftRight className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>

                                                <div className="mt-2 flex justify-between items-center">
                                                    <div className="flex items-center text-[10px] font-bold text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">
                                                        Qty: {item.quantity}
                                                    </div>
                                                     <div className="text-right">
                                                        <span className="text-sm font-black text-primary">
                                                            {currentPrice > 0 ? `₦${formatPrice(currentPrice * item.quantity)}` : "Price Awaiting"}
                                                        </span>
                                                     </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Admin Special Pricing */}
                                        {isSpecial && (user?.role === "admin" || user?.role === "staff") && (
                                            <div className="mt-3 pt-3 border-t border-primary/10 flex items-center gap-3">
                                                <div className="flex-1 relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-muted-foreground">₦</span>
                                                    <Input 
                                                        type="number" 
                                                        placeholder="Set Price" 
                                                        className="h-8 pl-6 text-xs font-bold rounded-lg border-primary/20 focus-visible:ring-primary"
                                                        value={item.customPrice || ""}
                                                        onChange={(e) => {
                                                            const newPrice = parseFloat(e.target.value);
                                                            setCart((prev: any) => {
                                                                if (!prev) return null;
                                                                const updatedProducts = prev.products.map((p: any) => 
                                                                    p.id === item.id ? { ...p, customPrice: newPrice } : p
                                                                );
                                                                return { ...prev, products: updatedProducts };
                                                            });
                                                        }}
                                                    />
                                                </div>
                                                <Button 
                                                    size="sm" 
                                                    className="h-8 rounded-lg px-4 text-[10px] font-black"
                                                    disabled={!item.customPrice}
                                                    onClick={async () => {
                                                        try {
                                                            await axios.put(`/api/dbhandler?model=cartItem&id=${item.id}`, {
                                                                customPrice: item.customPrice
                                                            });
                                                            
                                                             // Notify User
                                                            const message = `[PRICE UPDATE] Pharmacist has set the price for your request "${displayName}" to ₦${formatPrice(item.customPrice)}. Your total order has been updated.`;
                                                            await axios.post(`/api/dbhandler?model=message`, {
                                                                content: message,
                                                                senderId: user.id,
                                                                receiverId: cart.userId
                                                            });

                                                            toast.success("Price set and user notified!");
                                                            
                                                            // Refresh cart to update total
                                                            const freshCart = await axios.get(`/api/dbhandler?model=cart&id=${cart.id}`);
                                                            setCart(Array.isArray(freshCart.data) ? freshCart.data[0] : freshCart.data);
                                                        } catch (err) {
                                                            toast.error("Failed to update special price");
                                                        }
                                                    }}
                                                >
                                                    Set Price
                                                </Button>
                                            </div>
                                        )}
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    </div>

                    {/* Replacement Dialog */}
                    <Dialog open={!!replacingItem} onOpenChange={(open) => !open && setReplacingItem(null)}>
                        <DialogContent className="sm:max-w-[400px]">
                            <DialogHeader>
                                <DialogTitle>Replace Product</DialogTitle>
                                <CardDescription>
                                    Swapping: {replacingItem?.product?.name}
                                </CardDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="relative">
                                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                    <Input 
                                        placeholder="Search replacement..." 
                                        className="pl-9"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                                
                                <div className="space-y-2">
                                    {isSearching && <div className="text-center py-2"><Loader2 className="h-4 w-4 animate-spin mx-auto" /></div>}
                                    {potentialReplacements.map(p => (
                                        <div 
                                            key={p.id}
                                            className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
                                            onClick={() => handleSwapItem(p)}
                                        >
                                            <div className="flex items-center gap-3">
                                                <img src={p.images?.[0]} className="w-10 h-10 rounded object-cover" />
                                                 <div>
                                                    <p className="text-xs font-bold">{p.name}</p>
                                                    <p className="text-[10px] text-muted-foreground">₦{formatPrice(p.price)}</p>
                                                </div>
                                            </div>
                                            <Button size="sm" variant="ghost">Select</Button>
                                        </div>
                                    ))}
                                    {searchQuery.length > 2 && potentialReplacements.length === 0 && !isSearching && (
                                        <p className="text-center text-xs text-muted-foreground py-2">No products found</p>
                                    )}
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>

                    <div className="bg-muted/10 p-6 space-y-3 border-t mt-auto">
                        {!isLocked && user?.id !== 'nil' && (
                            <div className="space-y-1 mb-4 p-3 bg-background border rounded-lg">
                                <label className="text-sm font-medium flex items-center gap-2">
                                    Delivery Address
                                </label>
                                {user?.addresses && user?.addresses.length > 0 ? (
                                    <div className="space-y-2">
                                        <select
                                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            value={selectedAddressId ?? ""}
                                            onChange={(e) => setSelectedAddressId(e.target.value)}
                                        >
                                            {user.addresses.map((address: Address) => (
                                                <option key={address.id} value={address.id}>
                                                    {address.formattedAddress || [address.address, address.city, address.state].filter(Boolean).join(", ")}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <p className="text-sm text-muted-foreground">No saved addresses. Search for one or use your current location.</p>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <div className="relative min-w-0 flex-1">
                                        <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            aria-label="Search delivery address"
                                            placeholder="Type an address, then search OpenStreetMap"
                                            value={addressSearch}
                                            onChange={(event) => setAddressSearch(event.target.value)}
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter") {
                                                    event.preventDefault();
                                                    void searchDeliveryAddresses();
                                                }
                                            }}
                                            className="h-10 pl-9 pr-10 text-xs"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            title="Use current location"
                                            aria-label="Use current location"
                                            disabled={isLocatingAddress}
                                            onClick={useCurrentLocation}
                                            className="absolute right-1 top-1 h-8 w-8"
                                        >
                                            {isLocatingAddress
                                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                                : <LocateFixed className="h-4 w-4" />}
                                        </Button>
                                    </div>
                                    <Button type="button" size="sm" onClick={searchDeliveryAddresses} disabled={isSearchingAddress}>
                                        {isSearchingAddress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                                        <span className="sr-only">Search addresses</span>
                                    </Button>
                                </div>
                                {addressSuggestions.length > 0 && (
                                    <div className="max-h-48 overflow-y-auto rounded-lg border bg-background shadow-lg">
                                        {addressSuggestions.map((suggestion) => (
                                            <button
                                                key={suggestion.placeId}
                                                type="button"
                                                className="block w-full border-b px-3 py-2 text-left text-xs hover:bg-muted"
                                                onClick={() => saveMapAddress({ placeId: suggestion.placeId })}
                                            >
                                                {suggestion.description}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <Button
                                    type="button"
                                    variant={withDelivery ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setWithDelivery((current) => !current)}
                                    className="w-full"
                                >
                                    {withDelivery ? "Delivery (distance-based fee)" : "Pickup (no delivery fee)"}
                                </Button>
                                {withDelivery && isQuotingDelivery && (
                                    <p className="text-xs text-muted-foreground">Calculating road distance...</p>
                                )}
                                {withDelivery && deliveryQuoteError && (
                                    <p className="text-xs text-destructive">{deliveryQuoteError}</p>
                                )}
                            </div>
                        )}

                        <div className="flex justify-between text-sm">
                            <span>Subtotal</span>
                            <span>₦{formatPrice(subtotal)}</span>
                        </div>

                        <div className="flex justify-between text-sm">
                            <span className="flex items-center gap-2">
                                Delivery Fee
                                {!isLocked && withDelivery && (
                                    <span className="text-xs text-muted-foreground">
                                        ({selectedAddress?.state || "Delivery"} · ₦{deliveryPricePerKm}/km)
                                    </span>
                                )}
                            </span>
                            <span>
                                {isLocked && deliveryFee === 0
                                    ? "FREE / PICKUP"
                                    : !withDelivery
                                        ? "FREE / PICKUP"
                                        : `₦${deliveryFee.toLocaleString("en-NG")}${deliveryDistanceKm !== null ? ` (${deliveryDistanceKm.toFixed(1)} km)` : ""}`}
                            </span>
                        </div>

                        <Separator />

                        <div className="flex justify-between font-semibold text-lg">
                            <span>Total</span>
                            <span>₦{formatPrice(totalAmount)}</span>
                        </div>

                        {!isLocked && user && (!withDelivery || selectedAddressId) && (
                             <div className="space-y-2 w-full mt-4">
                                 <Button 
                                     className="w-full h-12 rounded-xl font-black bg-gradient-to-r from-indigo-600 to-violet-600 hover:scale-[1.02] transition-transform shadow-lg shadow-indigo-500/20" 
                                     onClick={handleWalletPayment}
                                     disabled={isPayingWithWallet || (withDelivery && (isQuotingDelivery || !!deliveryQuoteError))}
                                 >
                                     {isPayingWithWallet ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shield className="mr-2 h-4 w-4" />}
                                     Pay in Full with Health Wallet
                                 </Button>

                                 <div className="grid grid-cols-1 gap-2">
                                     {!paymentCheckout ? (
                                         <Button
                                             className="w-full h-12 rounded-xl font-bold border-2"
                                             variant="outline"
                                             onClick={initiateCardPayment}
                                             disabled={isStartingCardPayment || (withDelivery && (isQuotingDelivery || !!deliveryQuoteError))}
                                         >
                                             {isStartingCardPayment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                             Prepare secure card payment
                                         </Button>
                                     ) : (
                                     <MonnifyPaymentButton
                                         reference={paymentCheckout.tx_ref}
                                         amount={paymentCheckout.amount}
                                         currency="NGN"
                                         email={user?.email || ''}
                                         phoneNumber={user?.phone || ''}
                                         name={user?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Guest'}
                                         onSuccess={async () => {
                                             if (!paymentCheckout) return;
                                             try {
                                                 const confirmation = await axios.post('/api/payment?action=confirm', {
                                                     tx_ref: paymentCheckout.tx_ref,
                                                     method: 'monnify',
                                                 });
                                                 if (!confirmation.data.success) {
                                                     throw new Error(confirmation.data.message || "Payment could not be verified.");
                                                 }
                                                 setCart((current) => current ? { ...current, status: "paid" } : null);
                                                 setPaymentCheckout(null);
                                                 toast.success("Payment verified and order marked as paid.");
                                                 onPaymentSuccess?.();
                                             } catch (error) {
                                                 console.error('Payment confirmation failed', error);
                                                 toast.error('Payment could not be verified. Please contact the pharmacy before retrying.');
                                             }
                                         }}
                                         onFailure={(error) => {
                                             console.error('Monnify error', error);
                                         }}
                                     />
                                     )}
                                 </div>
                             </div>
                        )}
                        {!isLocked && user && withDelivery && !selectedAddressId && (
                             <p className="text-sm text-destructive mt-2 text-center font-bold">Please add an address in your account settings.</p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
