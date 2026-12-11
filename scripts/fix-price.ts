import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

(async () => {
  try {
    const updated = await prisma.product.update({
      where: { id: '6a023f344298cee377cfede9' },
      data: { price: 7700 }
    });

    console.log('✅ Product updated!');
    console.log('Database selling price: ₦' + updated.price.toLocaleString());
  } finally {
    await prisma.$disconnect();
  }
})();
