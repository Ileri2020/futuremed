import { prisma } from "@/lib/prisma";

export async function notifyPaidPrescriptionOrder(cartId: string): Promise<boolean> {
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      user: { select: { id: true } },
      products: {
        include: {
          product: {
            select: { name: true, requiresPrescription: true, regulatoryClassification: true },
          },
        },
      },
    },
  });
  if (
    !cart ||
    cart.status !== "paid" ||
    cart.channel !== "online" ||
    cart.pharmacyReviewNotifiedAt
  ) {
    return false;
  }

  const reviewItems = cart.products.filter((item) =>
    item.isSpecial ||
    item.product?.requiresPrescription ||
    item.product?.regulatoryClassification === "Prescription Medicine"
  );
  if (reviewItems.length === 0) return false;

  const supportUser = await prisma.user.findFirst({
    where: { role: { in: ["admin", "staff"] } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (!supportUser) {
    console.error(`Paid prescription order ${cart.id} has no staff account to notify.`);
    return false;
  }

  const productList = reviewItems.map((item) =>
    `${item.product?.name || item.customName || "Requested product"} (x${item.quantity})`
  ).join(", ");

  return prisma.$transaction(async (transaction) => {
    const claimed = await transaction.cart.updateMany({
      where: {
        id: cart.id,
        status: "paid",
        pharmacyReviewNotifiedAt: null,
      },
      data: { pharmacyReviewNotifiedAt: new Date() },
    });
    if (claimed.count !== 1) return false;

    await transaction.message.create({
      data: {
        senderId: supportUser.id,
        receiverId: cart.user.id,
        content: `Prescription review requested for paid order #${cart.id}. Please review: ${productList}.`,
      },
    });
    return true;
  });
}
