import type { Prisma } from "@prisma/client"

export const APPROVED_INVENTORY_WHERE: Prisma.InventoryWhereInput = {
  OR: [
    { approvalStatus: "approved" },
    { approvalStatus: null },
    { approvalStatus: { isSet: false } },
  ],
}

export const APPROVED_STOCK_WHERE: Prisma.StockWhereInput = {
  OR: [
    { inventoryId: null },
    { inventoryId: { isSet: false } },
    { inventory: { is: APPROVED_INVENTORY_WHERE } },
  ],
}
